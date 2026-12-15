# Frontend Security Review

## Scope and method

Reviewed the frontend repository only (`HeirVault-app`): routes in `src/app`, components/hooks, wallet and SDK boundary modules in `src/lib/stellar/*` and `src/lib/sdk/heirvault.ts`, repository/persistence code, public pages, configuration, CI and dependency lockfile. No contract or SDK source was modified.

Security checks run in this pass:

- Static review of secret handling, storage, HTML injection sinks, external links and transaction gating.
- `npm audit --omit=dev` (production dependency tree) and `npm audit` (including dev tooling) before and after a non-breaking `npm audit fix`.
- Unit/component tests and real-browser Testnet E2E run (see [FRONTEND_TEST_REPORT.md](FRONTEND_TEST_REPORT.md) and `docs/frontend-e2e-evidence.json`).

## Threat model and trust boundaries

| Boundary | Trust assumption | Frontend control |
|---|---|---|
| Wallet extension (Freighter) | Holds private keys; user approves every signature | Frontend requests only public address and `signTransaction`; never asks for seed phrases or secret keys |
| Soroban contract | Authoritative for ownership, allocations, balances, status, approvals and claims | All reads decode chain state; all writes submit through `heirvault-sdk`; success is shown only after confirmed RPC hash |
| Soroban RPC / Horizon | Untrusted transport to chain state; can fail or return malformed data | Read decoders validate field shapes and throw `ContractReadError` instead of fabricating; transaction failures/rejections are non-success states |
| Browser storage | Local overlay only (labels, descriptions, submitted history, drafts) | Never treated as chain truth; chain reads override status/allocations/balances |
| User input | Untrusted strings, addresses, amounts | StrKey validation, decimal parsing, allocation validation, React-escaped rendering; contract remains final authority |

## Controls verified

### Secret handling and key custody

- No seed phrase, private key or secret credential input exists in the UI; `/security`, wallet modal and confirmation steps state that only public addresses and signatures are requested.
- All environment variables are public `NEXT_PUBLIC_*` build-time config; `.env.example` documents that no secrets belong there and `.gitignore` excludes local env files.
- E2E tests use ephemeral funded keypairs in the Node test process; the page receives only a protocol-level Freighter shim that requests signatures, and no secret is injected into browser storage or DOM.
- Errors rendered by `TxStatus` are mapped SDK/contract messages; no key material is logged.

### Wallet / network guard and transaction honesty

- Writes preflight contract configuration, wallet connection and network passphrase match before simulation/signing.
- Wrong-network wallets show a persistent warning and produce a failed transaction state; no signature request or submission is reported as success (`e2e/full-lifecycle.spec.ts` verifies this on Testnet).
- Every write goes through `HeirVaultClient` methods (`createVault`, `deposit`, `addBeneficiary`, `updateBeneficiary`, `removeBeneficiary`, `addGuardian`, `removeGuardian`, `setGuardianThreshold`, `guardianApprove`, `checkIn`, `activateVault`, `cancelVault`, `withdraw`, `claim`). No duplicated ABI or contract write implementation exists in the frontend.
- A rejected signature is reported as rejected; a failed or unconfirmed transaction never mutates the local vault overlay or shows a success hash. Deployment failure preserves the confirmed create hash/created vault id instead of claiming nothing changed.
- Activation UI distinguishes "conditions met" from on-chain `Activated`/Triggered state; beneficiaries cannot claim until the contract reports the vault activated (`activate_vault` is a separate permissionless transaction).
- Contract error codes are preserved in `ContractReadError`; only contract error code `2` (`VaultNotFound`) maps to a missing vault, while transport/account errors surface as errors rather than false "not found".

### Input handling and browser safety

- No `dangerouslySetInnerHTML`, `eval`, `new Function`, or raw HTML injection sink in `src/`.
- Address inputs are validated with Stellar StrKey checks (`src/lib/vault/strkey.ts`); amounts use exact string/bigint math (`toBaseUnits`) and reject invalid decimal strings; allocation bases points are validated client-side and enforced on-chain.
- External explorer/Stellar/GitHub links are built from validated public config/constants and rendered with `rel="noreferrer"`; contract ids and vault ids used in paths/inputs are parsed/validated.
- Repository treats chain state as authoritative; local storage cannot override on-chain owner, balance, beneficiaries, guardians or vault status.
- Public `/verify/[id]` and `/inherit/[id]` never request wallet access for reads; actions remain disabled/blocked without the required wallet authorization.

### Persistence and privacy

- Browser storage keys are limited to local vault overlay (`heirvault.vaults.v1`) and wallet adapter preference (`heirvault.wallet.adapter`); see [FRONTEND_PRIVACY_REVIEW.md](FRONTEND_PRIVACY_REVIEW.md).
- No analytics, tracking pixels, third-party scripts or backend user data store are configured.
- Local overlay data is plaintext in browser storage and is documented as a residual privacy risk.

## Dependency security

Audit on 2026-12-15:

| Tree | Before `npm audit fix` | After non-breaking `npm audit fix` |
|---|---|---|
| Production (`npm audit --omit=dev`) | 6 vulnerabilities: 1 critical (`next`), 5 high (`follow-redirects`, `next`/`postcss`, `toml`) | 5 vulnerabilities: 4 high (`postcss` nested under `next`, `toml` under `@stellar/stellar-sdk`) + 1 moderate (reported in transitive chain) |
| All dependencies (`npm audit`) | 18 vulnerabilities: 4 critical, 6 high, 8 moderate | 8 vulnerabilities: 2 critical, 4 high, 2 moderate |

What was fixed without breaking changes:

- `next` updated within the `15.5.x` range to `15.5.31` (resolved the critical Next.js advisories and removed the `follow-redirects`/`cross-spawn`/`ws`/`minimatch` advisories available through non-breaking updates).
- Top-level `postcss` updated to `8.5.29`; build, lint and tests pass with the updated lockfile.

Residual advisories and why they remain:

1. **`postcss` nested inside `next@15.5.31` (`8.4.31`, high).** `npm audit` only offers a breaking upgrade to `next@16.5.2`; the frontend pins Next 15 and is verified on Next 15.5.31. The advisory affects build-time PostCSS processing of untrusted CSS source maps; this app does not process user-supplied CSS. Track an upstream Next 15 patch or include the Next 16 upgrade in a planned migration.
2. **`toml` under `@stellar/stellar-sdk@13.x` via `heirvault-sdk` (high, no fix available).** Pulled transitively for Soroban contract spec TOML parsing at build/client bundling. The app does not parse attacker-controlled TOML at runtime; upgrading requires an authorized SDK/SDK-dependency update in the SDK repository.
3. **Dev-only `vitest`/`tinypool`/`@vitest/mocker` (critical/moderate).** Fix requires breaking `vitest@5.1.2`; dev tooling is not shipped to production. Track migration separately; existing test suite passes on Vitest 3.

## Testnet verification evidence

The Playwright suite in `e2e/full-lifecycle.spec.ts` runs against the verified Testnet deployment in `contracts/deployed-testnet.json` with independent ephemeral owner, beneficiary, guardian and keeper keypairs through a protocol-level Freighter shim. It exercises real contract writes, verifies rejected signature behavior, premature-activation rejection, wrong-network blocking, unauthorized-address restrictions, guardian approvals, permissionless activation and exact beneficiary claims. Actual transaction hashes and observed checks are recorded in `docs/frontend-e2e-evidence.json`; results are in `docs/frontend-playwright-results.json`. See [FRONTEND_TEST_REPORT.md](FRONTEND_TEST_REPORT.md) for the latest run outcome.

## Residual security recommendations

- Deploy with HTTP security headers (HSTS, `X-Content-Type-Options`, `Referrer-Policy`, frame-ancestors/CSP) at the hosting/CDN layer; `next.config.ts` disables `x-powered-by` but does not define a full CSP because Next.js inline runtime scripts require careful nonce/hash setup.
- Keep `NEXT_PUBLIC_ENABLE_DEV_FIXTURES=false` in production; fixture mode is only for explicitly requested local demos without a contract.
- Monitor upstream Next 15 patch releases and SDK updates for the residual `postcss`/`toml` advisories.
- Treat beneficiary labels/descriptions as public-browser local notes, not confidential data.
