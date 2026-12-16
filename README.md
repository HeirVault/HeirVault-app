# HeirVault App

Next.js frontend for **HeirVault**, a Stellar/Soroban inheritance vault: owners lock an asset, name beneficiaries and optional guardians, and prove liveness with periodic check-ins. If the configured activation conditions are met, beneficiaries claim their on-chain allocations directly from the contract.

This repository is **only the frontend**. The on-chain contract and the TypeScript SDK live in separate repositories:

- Contracts: <https://github.com/HeirVault/heirvault-contracts>
- SDK: <https://github.com/HeirVault/heirvault-sdk> (vendored tarball at `vendor/heirvault-sdk-0.1.0.tgz`)
- Frontend: <https://github.com/HeirVault/HeirVault-app>

The app is non-custodial. It never requests, stores or transmits private keys or seed phrases; Freighter signs transactions locally.

## Features

- **Owner:** create a vault with an 8-step wizard (details, asset/deposit, beneficiaries, shares, guardians, activation policy, review, confirmation), top up the vault, check in, cancel, and withdraw remaining funds after cancellation.
- **Resumable deployment:** if a multi-transaction setup is interrupted, the created vault id and confirmed hash are retained and the wizard or `/vault/[id]` can resume by re-reading chain state and submitting only the remaining steps.
- **Beneficiary:** discover vaults where the connected wallet is a beneficiary, review allocation/eligibility, and claim after activation.
- **Guardian:** open a shared vault link and approve activation with an independent wallet.
- **Public verification:** wallet-free read of a vault's on-chain state at `/verify/[id]`.
- **Operations:** dashboard totals, filters, recent activity, beneficiary assignments, transaction history with explorer links, wallet network guard, refresh/copy/disconnect controls, and honest transaction phases.
- **On-chain writes:** all contract writes go through the official `heirvault-sdk` client (`createVault`, `deposit`, `addBeneficiary`, `updateBeneficiary`, `removeBeneficiary`, `addGuardian`, `removeGuardian`, `setGuardianThreshold`, `guardianApprove`, `checkIn`, `activateVault`, `cancelVault`, `withdraw`, `claim`). Success is shown only after RPC confirms the transaction.
- **Security and diagnostics:** per-request nonce CSP, strict security headers, and privacy-safe same-origin client error reporting to runtime logs (keys and hashes redacted, no third-party telemetry).

## Routes

| Route | Description |
|---|---|
| `/` | Landing page: lifecycle, roles, security summary, FAQ preview |
| `/how-it-works` | Lifecycle phases, roles and wallet-signed flow |
| `/security` | Security practices and reporting |
| `/faq` | Frequently asked questions |
| `/docs` | Setup, environment variables and repository links |
| `/privacy` | Client-side storage, public chain data, diagnostics and third parties |
| `/terms` | Non-custodial terms and network risk disclosure |
| `/dashboard` | Owned vaults, stats, filters, recent activity, beneficiary assignments |
| `/vault/new` | Vault creation wizard and deployment |
| `/vault/[id]` | Vault detail: overview, beneficiaries, guardians, check-in, deposit, withdraw, management, resume setup, history |
| `/beneficiaries` | Owner beneficiary management (add/update/remove allocations on-chain) |
| `/inherit/[id]` | Beneficiary claim page |
| `/verify` | Vault id entry for public verification |
| `/verify/[id]` | Public, wallet-free vault view |
| `/api/client-errors` | Same-origin sanitized client diagnostic sink (logs to runtime logs) |

## Tech stack

- Next.js 16 App Router, React 19, TypeScript (strict)
- Tailwind CSS 3 with the `hv-*` design system and accessibility utilities
- `heirvault-sdk` (official SDK), `@stellar/stellar-sdk`, `@stellar/freighter-api`
- Vitest + React Testing Library + jsdom for unit/component tests
- Playwright + Chromium for real-browser Testnet E2E

## Getting started

### Requirements

- Node.js 22.12+ (see `.nvmrc`)
- npm

```bash
npm install
cp .env.example .env.local
npm run dev
```

The default `.env.example` points at the verified Testnet deployment in `contracts/deployed-testnet.json`:

- Network: Stellar Testnet (`Test SDF Network ; September 2015`)
- RPC: `https://soroban-testnet.stellar.org`
- Contract: `CD5GHPYFX6KIJINTOTEC2VWXRO5SLLNIHA5FS3HXQEHHTQ5K5A67KLPS`
- Native XLM SAC: `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` (7 decimals)

### Environment variables

All variables are public `NEXT_PUBLIC_*` build-time configuration. Never place secret keys, seed phrases, API secrets or privileged credentials in them.

| Variable | Purpose | Default in `.env.example` |
|---|---|---|
| `NEXT_PUBLIC_STELLAR_NETWORK` | `testnet`, `mainnet`, `futurenet`, `standalone` | `testnet` |
| `NEXT_PUBLIC_STELLAR_RPC_URL` | Soroban RPC endpoint | Testnet RPC |
| `NEXT_PUBLIC_STELLAR_HORIZON_URL` | Horizon endpoint | Testnet Horizon |
| `NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE` | Passphrase override (standalone/custom) | blank (network default) |
| `NEXT_PUBLIC_HEIRVAULT_CONTRACT_ID` | Deployed HeirVault contract (`C…`) | Verified Testnet contract |
| `NEXT_PUBLIC_USDC_CONTRACT_ID` | Asset SAC contract (`C…`) | Native XLM SAC on Testnet |
| `NEXT_PUBLIC_USDC_SYMBOL` | Asset symbol shown in UI | `XLM` |
| `NEXT_PUBLIC_USDC_DECIMALS` | Asset decimals | `7` |
| `NEXT_PUBLIC_EXPLORER_BASE_URL` | Explorer base URL | `https://stellar.expert/explorer/testnet` |
| `NEXT_PUBLIC_EXPLORER_TX_PATH` | Transaction path segment | `/tx` |
| `NEXT_PUBLIC_EXPLORER_ACCOUNT_PATH` | Account path segment | `/account` |
| `NEXT_PUBLIC_EXPLORER_CONTRACT_PATH` | Contract path segment | `/contract` |
| `NEXT_PUBLIC_ENABLE_DEV_FIXTURES` | Local fixtures when no contract is configured | `false` (set `true` for local UI demos) |
| `NEXT_PUBLIC_ENABLE_ERROR_REPORTING` | Send sanitized client error reports to `/api/client-errors` | `true` (set `false` to disable) |

Development fixtures are clearly labelled and only used when no real contract is configured and the flag is enabled. On-chain actions never fabricate success: an unconfigured or malformed contract id produces a `not-configured` state.

## Verification and tests

```bash
npm run verify      # typecheck + lint + unit/component tests
npm run build       # production build
npm run test:e2e    # Playwright real-browser lifecycle against Stellar Testnet
npm audit --audit-level=high
```

`npm run test:e2e` builds and starts the production app, funds ephemeral Friendbot accounts, connects independent owner/beneficiary/guardian/keeper wallets through a protocol-level Freighter shim, and records actual hashes/checks in `docs/frontend-e2e-evidence.json` and `docs/frontend-playwright-results.json`. It requires network access to Testnet RPC/Horizon/Friendbot. Chromium system dependencies can be installed with `npx playwright install --with-deps chromium`.

The opt-in live read smoke test runs with:

```bash
HEIRVAULT_E2E=1 npm test -- src/lib/stellar/testnet-e2e.test.ts
```

Latest verified local results (2026-12-16): `npm run verify` passed (23 files, 216 tests passed, 3 opt-in live tests skipped); `npm run build` passed (Next.js 16.5.2, all routes dynamic for nonce CSP); `npm audit --audit-level=high` and `npm audit --omit=dev` report 0 vulnerabilities; `npm run test:e2e` passed 2/2 Playwright tests (2.4 m, 14 confirmed Testnet transactions on vault #16, all 14 evidence checks green); responsive/accessibility smoke passed 36/36 checks (12 routes × 3 viewports) with zero overflow or errors. See [FRONTEND_TEST_REPORT.md](docs/FRONTEND_TEST_REPORT.md) and the evidence JSON files.

## Wallet support

Freighter is the supported wallet (via `@stellar/freighter-api`). The wallet adapter requests only the public address and transaction signatures. If the wallet is on a different network than the app configuration, a persistent wrong-network warning is shown and write preflight blocks transactions.

Guardian discovery uses a shared vault link: there is no on-chain reverse index by guardian address, so an owner shares `/vault/[id]` with each guardian, who connects an authorized wallet and approves.

### Wallet setup

1. Install the [Freighter](https://www.freighter.app/) browser extension and create or import a Stellar account.
2. Switch Freighter to **Testnet** (or the network configured by `NEXT_PUBLIC_STELLAR_NETWORK`).
3. Fund the Testnet account with Friendbot if needed (`https://friendbot.stellar.org/?addr=G...`).
4. Open the app and click **Connect wallet**; approve the public-address request. The app never asks for a seed phrase or private key.

## Testnet setup

`.env.example` already points to the verified Testnet contract and native XLM SAC in `contracts/deployed-testnet.json`. Copy it to `.env.local` and restart the dev server after changing any `NEXT_PUBLIC_*` value (they are inlined at build/start time). To verify the deployment independently, open `/verify/[id]` or run:

```bash
HEIRVAULT_E2E=1 npm test -- src/lib/stellar/testnet-e2e.test.ts
```

## SDK integration

All contract writes go through the official `heirvault-sdk` client constructed in `src/lib/sdk/heirvault.ts`; no React component builds raw contract operations. Contract reads are simulated with SDK helpers in `src/lib/stellar/contract.ts`, which decodes contract values into the frontend's domain types and preserves contract error codes. Create, deposit, beneficiary/guardian management, check-in, activation, cancellation, withdrawal and claims use the matching SDK client methods.

The SDK is consumed as the vendored tarball `vendor/heirvault-sdk-0.1.0.tgz` via `file:` so CI and Vercel builds do not require registry or GitHub package credentials. Update the tarball only from an authorized `heirvault-sdk` release. A narrow build loader (`tools/heirvault-sdk-csp-loader.cjs`) rewrites only the SDK's optional Freighter `new Function` dynamic-import helper to native dynamic import so strict CSP without `'unsafe-eval'` works without editing the SDK.

## User journeys

- **Owner:** connect Freighter → create a vault in the 8-step wizard (wallet signs create, beneficiary/guardian setup, threshold and deposit transactions) → monitor on `/dashboard` or `/vault/[id]` → check in before the deadline → top up, manage beneficiaries on `/beneficiaries`, cancel and withdraw if needed. If setup is interrupted, resume from the wizard or vault page; only missing steps are submitted.
- **Beneficiary:** connect the beneficiary wallet → see assigned vaults on `/dashboard` or open `/inherit/[id]` → claim the exact allocation after the vault is triggered on-chain.
- **Guardian:** open the shared `/vault/[id]` link → connect a guardian wallet → approve activation → anyone may submit the permissionless activation transaction once conditions are met.
- **Public verifier:** open `/verify` or `/verify/[id]` without a wallet to read public on-chain state.

## Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| **Not configured** banner or disabled actions | `NEXT_PUBLIC_HEIRVAULT_CONTRACT_ID` is missing/malformed; set it from `.env.example` and rebuild/restart |
| Wrong-network warning | Freighter is on a different passphrase than the app; switch the wallet network or update `NEXT_PUBLIC_STELLAR_NETWORK` |
| "Vault not found" on a shared link | The id does not exist on the configured network/contract; confirm the link and network |
| Transaction failed with insufficient balance | Fund the wallet with Testnet XLM (fees/reserve) and the vault asset, then retry |
| Wallet extension not detected | Install/enable Freighter and reload the page |
| E2E fails before signing | Check network access to Soroban Testnet RPC/Horizon/Friendbot and run `npx playwright install --with-deps chromium` |
| Partial setup failure during vault creation | Keep the reported vault id; open `/vault/[id]` or the wizard's Resume setup action. Resume re-reads chain state and submits only remaining steps. |

## Security limitations

- The frontend is non-custodial and never requests, stores or logs seed phrases or private keys; Freighter holds keys and signs locally. Never place secrets in `NEXT_PUBLIC_*` variables.
- Client-side validation and status display are presentation only; the Soroban contract is the final authority for ownership, allocations, activation and claims. The UI distinguishes "conditions met" from on-chain `Activated`.
- Local vault labels, descriptions and transaction history are plaintext browser storage overlay data; only addresses, allocations, approvals and balances are on-chain. Clearing browser storage loses local metadata/history.
- Guardian discovery uses a shared `/vault/[id]` link because there is no on-chain reverse index by guardian address.
- Client error reporting sends only sanitized diagnostics to the same-origin `/api/client-errors` route (logged in hosting runtime logs); wallet addresses, 56-character keys, 64-hex hashes and control characters are redacted, messages/paths are truncated, and no third-party analytics or telemetry is used. Set `NEXT_PUBLIC_ENABLE_ERROR_REPORTING=false` to disable it.
- Automated checks cover Chromium responsive/accessibility smoke and lifecycle E2E; there is no cross-browser matrix, screen-reader run, or automated axe/Lighthouse audit yet.
- Dependency audit is currently clean (`npm audit` 0 vulnerabilities); continuous monitoring of upstream SDK/tooling advisories is still recommended.

## Contributing

1. Work from an issue or scoped task; keep contract/SDK changes in their own repositories.
2. Create a branch, make focused changes and add/update tests for behavior changes.
3. Run `npm run verify`, `npm audit --audit-level=high` and `npm run build` before opening a PR; run `npm run test:e2e` for on-chain flow changes.
4. Do not commit secrets, `.env.local`, private keys or generated artifacts (`test-results/`, `.next/`, `tsconfig.tsbuildinfo`).
5. Keep documentation and `docs/frontend-e2e-evidence.json` synchronized with verified results.

## Screenshots

This repository does not currently ship static screenshot assets. Run `npm run dev` locally (or with `NEXT_PUBLIC_ENABLE_DEV_FIXTURES=true` for a clearly labelled fixture demo without a contract) to view the landing, dashboard, vault creation wizard, vault detail and public verification pages.

## Project structure

```
src/
  app/                 # App Router pages, API route and route chrome
  components/
    beneficiaries/     # allocation editor/list/manager
    claims/            # beneficiary claim experience
    dashboard/         # stats and recent activity
    guardians/         # approval panel, form, list
    layout/            # header, footer, status banners, client error monitor
    ui/                # design-system primitives
    vault/             # detail panels, pending setup resume, wizard, list/filter/status
    wallet/            # connection modal, indicator, gate, network badge
  hooks/               # useVault, useWallet, useBeneficiaries, useCountdown, useBeneficiaryVaults
  lib/
    monitoring.ts      # sanitized client error reporting
    security/          # nonce CSP builder
    sdk/               # official SDK client factory
    stellar/           # network/config/contract decode/explorer/transactions/wallet
    vault/             # domain types, calculations, validation, deployment resume, repository, fixtures
  proxy.ts             # Next.js 16 request proxy attaching per-request CSP nonce
contracts/             # deployed Testnet manifest and contract spec snapshot
e2e/                   # Playwright Testnet lifecycle suite and support
docs/                  # audits, reviews, benchmark, test/deployment/readiness reports
tools/                 # narrow SDK build compatibility loader
```

## Documentation

- [Frontend architecture and component inventory](docs/FRONTEND_ARCHITECTURE.md)
- [Repository cleanup report](docs/FRONTEND_REPOSITORY_CLEANUP_REPORT.md)
- [Baseline audit](docs/FRONTEND_BASELINE_AUDIT.md)
- [Security review](docs/FRONTEND_SECURITY_REVIEW.md)
- [Privacy review](docs/FRONTEND_PRIVACY_REVIEW.md)
- [Test report](docs/FRONTEND_TEST_REPORT.md)
- [SoroWill benchmark](docs/SOROWILL_FRONTEND_BENCHMARK.md)
- [Deployment report](docs/FRONTEND_DEPLOYMENT_REPORT.md)
- [Production readiness](docs/FRONTEND_PRODUCTION_READINESS.md)
- [Compatibility](docs/COMPATIBILITY.md)
- [Release notes](docs/RELEASE.md)

## Deployment

Build-time environment variables can be set in the hosting provider (for Vercel, Project Settings → Environment Variables) and override the committed public defaults in `.env.production`, which mirror the Testnet values above. The repository's existing Vercel project is `heir-vault-app` (production URL `https://heir-vault-app.vercel.app`). See [FRONTEND_DEPLOYMENT_REPORT.md](docs/FRONTEND_DEPLOYMENT_REPORT.md) for current deployment verification details and rollback steps. Minimum production configuration:

```env
NEXT_PUBLIC_STELLAR_NETWORK=testnet
NEXT_PUBLIC_STELLAR_RPC_URL=https://soroban-testnet.stellar.org
NEXT_PUBLIC_STELLAR_HORIZON_URL=https://horizon-testnet.stellar.org
NEXT_PUBLIC_HEIRVAULT_CONTRACT_ID=CD5GHPYFX6KIJINTOTEC2VWXRO5SLLNIHA5FS3HXQEHHTQ5K5A67KLPS
NEXT_PUBLIC_USDC_CONTRACT_ID=CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC
NEXT_PUBLIC_USDC_SYMBOL=XLM
NEXT_PUBLIC_USDC_DECIMALS=7
NEXT_PUBLIC_EXPLORER_BASE_URL=https://stellar.expert/explorer/testnet
NEXT_PUBLIC_ENABLE_DEV_FIXTURES=false
NEXT_PUBLIC_ENABLE_ERROR_REPORTING=true
```

## License

MIT.
