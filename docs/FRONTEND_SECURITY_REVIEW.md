# Frontend Security Review

## Scope and method

Reviewed the frontend repository only (`HeirVault-app`): routes and API handlers in `src/app`, proxy/CSP in `src/proxy.ts` and `src/lib/security/csp.ts`, components/hooks, wallet and SDK boundary modules in `src/lib/stellar/*` and `src/lib/sdk/heirvault.ts`, monitoring in `src/lib/monitoring.ts`, repository/persistence code, public pages, configuration, CI and dependency lockfile. No contract or SDK source was modified.

Security checks run in this pass (2026-12-16):

- Static review of secret handling, storage, HTML injection sinks, external links, CSP compatibility and transaction gating.
- `npm audit --audit-level=high`, `npm audit --omit=dev` and full `npm audit` after the framework/dependency upgrade.
- Unit/component tests (including CSP, monitoring sanitizer and error route tests) and real-browser Testnet E2E run against the production build under strict CSP.

## Threat model and trust boundaries

| Boundary | Trust assumption | Frontend control |
|---|---|---|
| Wallet extension (Freighter) | Holds private keys; user approves every signature | Frontend requests only public address and `signTransaction`; never asks for seed phrases or secret keys |
| Soroban contract | Authoritative for ownership, allocations, balances, status, approvals and claims | All reads decode chain state; all writes submit through `heirvault-sdk`; success is shown only after confirmed RPC hash |
| Soroban RPC / Horizon | Untrusted transport to chain state; can fail or return malformed data | Read decoders validate field shapes and throw `ContractReadError` instead of fabricating; transaction failures/rejections are non-success states |
| Browser storage | Local overlay only (labels, descriptions, submitted history, drafts) | Never treated as chain truth; chain reads override status/allocations/balances |
| User input | Untrusted strings, addresses, amounts | StrKey validation, decimal parsing, allocation validation, React-escaped rendering; contract remains final authority |
| Client diagnostics | Browser errors may contain keys, hashes or route details | Sanitized before same-origin POST to `/api/client-errors`; caught errors expose only a digest reference to users |

## Controls verified

### Content Security Policy and security headers

- Strict per-request nonce CSP generated in `src/proxy.ts` via `src/lib/security/csp.ts` and attached to responses and Next.js scripts. Root layout awaits `connection()` so every request is dynamically rendered and receives a fresh nonce.
- Production CSP verified live on the local production server:
  - `script-src 'self' 'nonce-…' 'strict-dynamic'` (no `'unsafe-eval'`, no `'unsafe-inline'`)
  - `connect-src 'self'` plus configured Testnet Soroban RPC and Horizon origins
  - `default-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, `upgrade-insecure-requests`
  - `style-src 'self' 'unsafe-inline'` retained for inline style attributes used by React/Next UI primitives; no script execution is permitted from inline styles.
- Security headers set in `next.config.ts`: HSTS (`max-age=63072000; includeSubDomains; preload`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()`, `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`, `X-Permitted-Cross-Domain-Policies: none`; `poweredByHeader: false`.
- The vendored SDK previously evaluated `new Function("specifier", "return import(specifier);")` at module load. `tools/heirvault-sdk-csp-loader.cjs` rewrites only that helper (via Turbopack/webpack build rule in `next.config.ts`) to native dynamic import; no SDK source was edited and CSP was not weakened.

### Client error reporting and failure handling

- Route errors and global `error`/`unhandledrejection` events report through `src/lib/monitoring.ts` only when `NEXT_PUBLIC_ENABLE_ERROR_REPORTING=true`.
- Sanitizer redacts 56-character Stellar keys (`S`/`G`/`C` prefixes), 64-hex hashes, control characters and collapses whitespace; truncates messages to 500 characters and paths to 200 characters. Reports are deduped per signature up to 20 per session.
- `POST /api/client-errors` validates same-origin `Origin`/host, `application/json` content type, byte size ≤ 4096 and allowed payload fields/sources; returns 204 for accepted reports, 403 cross-origin, 413 oversized, 415 wrong content type, 400 malformed, with `Cache-Control: no-store`. Accepted entries log as `[heirvault-client-error]` JSON to hosting runtime logs.
- Ordinary users see only a reference digest in the route error boundary, not stack traces or raw error messages. No secrets or wallet data are transmitted, and no third-party monitoring service is used.

### Secret handling and key custody

- No seed phrase, private key or secret credential input exists in the UI; `/security`, wallet modal and confirmation steps state that only public addresses and signatures are requested.
- All environment variables are public `NEXT_PUBLIC_*` build-time config; `.env.example` documents that no secrets belong there and `.gitignore` excludes local env files.
- E2E tests use ephemeral funded keypairs in the Node test process; the page receives only a protocol-level Freighter shim that requests signatures, and no secret is injected into browser storage or DOM.
- Errors rendered by `TxStatus` are mapped SDK/contract messages; client error diagnostics are sanitized and contain no key material.

### Wallet / network guard and transaction honesty

- Writes preflight contract configuration, wallet connection and network passphrase match before simulation/signing.
- Wrong-network wallets show a persistent warning and produce a failed transaction state; no signature request or submission is reported as success (`e2e/full-lifecycle.spec.ts` verifies this on Testnet).
- Every write goes through `HeirVaultClient` methods (`createVault`, `deposit`, `addBeneficiary`, `updateBeneficiary`, `removeBeneficiary`, `addGuardian`, `removeGuardian`, `setGuardianThreshold`, `guardianApprove`, `checkIn`, `activateVault`, `cancelVault`, `withdraw`, `claim`). No duplicated ABI or contract write implementation exists in the frontend.
- A rejected signature is reported as rejected; a failed or unconfirmed transaction never mutates the local vault overlay or shows a success hash. Deployment failure preserves the confirmed create hash/created vault id instead of claiming nothing changed.
- Partial multi-transaction deployment persists desired setup and resumes idempotently by comparing against confirmed chain state (`src/lib/vault/deployment.ts`), submitting only missing steps.
- Activation UI distinguishes "conditions met" from on-chain `Activated`/Triggered state; beneficiaries cannot claim until the contract reports the vault activated (`activate_vault` is a separate permissionless transaction).
- Contract error codes are preserved in `ContractReadError`; only contract error code `2` (`VaultNotFound`) maps to a missing vault, while transport/account errors surface as errors rather than false "not found".

### Input handling and browser safety

- No `dangerouslySetInnerHTML`, `eval` or raw HTML injection sink in `src/`. The only `new Function` occurrence was in the vendored SDK loader helper and is replaced at build time with native dynamic import.
- Address inputs are validated with Stellar StrKey checks (`src/lib/vault/strkey.ts`); amounts use exact string/bigint math (`toBaseUnits`) and reject invalid decimal strings; allocation basis points are validated client-side and enforced on-chain.
- External explorer/Stellar/GitHub links are built from validated public config/constants and rendered with `rel="noreferrer"`; contract ids and vault ids used in paths/inputs are parsed/validated.
- Repository treats chain state as authoritative; local storage cannot override on-chain owner, balance, beneficiaries, guardians or vault status.
- Public `/verify/[id]` and `/inherit/[id]` never request wallet access for reads; actions remain disabled/blocked without the required wallet authorization.

### Persistence and privacy

- Browser storage keys are limited to local vault overlay (`heirvault.vaults.v1`), wallet adapter preference (`heirvault.wallet.adapter`) and E2E-only test key; see [FRONTEND_PRIVACY_REVIEW.md](FRONTEND_PRIVACY_REVIEW.md).
- No analytics, tracking pixels, third-party scripts or backend user data store are configured. The only API route is the same-origin sanitized diagnostic sink.
- Local overlay data is plaintext in browser storage and is documented as a residual privacy risk.

## Dependency security

Audit on 2026-12-16 after upgrading the framework and test toolchain:

| Tree | Result |
|---|---|
| Production (`npm audit --omit=dev`) | **0 vulnerabilities** |
| All dependencies (`npm audit --audit-level=high`) | **0 vulnerabilities** (exit 0) |

What changed from the previous review:

- Upgraded `next` from `15.5.31` to `16.5.2` (clears the nested PostCSS advisory and other Next 15 advisories), React/React DOM to `19.3.1`, `eslint-config-next` to `16.5.2`, and Vitest to `5.1.2` (clears dev-tooling advisories).
- Added `overrides.toml = "5.0.1"` to resolve the transitive TOML advisory under the Stellar SDK dependency chain while keeping `heirvault-sdk` 0.1.0/`@stellar/stellar-sdk` 13.1.0 compatibility verified by ABI/decode tests and Testnet E2E.
- CI now runs `npm audit --audit-level=high` in the verify job so high-severity regressions fail CI.

## Testnet verification evidence

The Playwright suite in `e2e/full-lifecycle.spec.ts` runs against the verified Testnet deployment in `contracts/deployed-testnet.json` with independent ephemeral owner, beneficiary, guardian and keeper keypairs through a protocol-level Freighter shim, against the production build under strict nonce CSP. It exercises real contract writes, verifies rejected signature behavior, premature-activation rejection, wrong-network blocking, unauthorized-address restrictions, guardian approvals, permissionless activation and exact beneficiary claims. Actual transaction hashes and observed checks are recorded in `docs/frontend-e2e-evidence.json`; results are in `docs/frontend-playwright-results.json`. Latest run: 2/2 passed, vault #16, 14 confirmed transactions, 14/14 checks. See [FRONTEND_TEST_REPORT.md](FRONTEND_TEST_REPORT.md).

## Residual security recommendations

- Keep `NEXT_PUBLIC_ENABLE_DEV_FIXTURES=false` in production; fixture mode is only for explicitly requested local demos without a contract.
- Keep `NEXT_PUBLIC_ENABLE_ERROR_REPORTING=true` and configure hosting runtime-log retention/alerts as needed; no third-party monitoring is configured.
- Preserve dynamic rendering/`connection()` and the proxy nonce flow if adding routes, so every script continues to receive a per-request nonce.
- Consider replacing `style-src 'unsafe-inline'` with hashes/nonces if inline style usage is removed in a future UI refactor.
- Continue monitoring upstream Next.js, Stellar SDK and wallet API releases and rerun `npm audit --audit-level=high` and Testnet E2E after upgrades.
- Treat beneficiary labels/descriptions as public-browser local notes, not confidential data.
