# Compatibility

## Runtime and toolchain

| Component | Supported / verified version |
|---|---|
| Node.js | 22.12+ (`.nvmrc` pins `22`; `engines.node` `>=22.12.0`) |
| Package manager | npm with committed `package-lock.json` |
| Next.js | `^16.5.2` (App Router, Turbopack build, proxy middleware, React 19) |
| React | `^19.3.1` |
| TypeScript | `^5.7.3`, strict mode |
| Tailwind CSS | `^3.4.17` |
| `heirvault-sdk` | Vendored `vendor/heirvault-sdk-0.1.0.tgz` (`file:` dependency so Vercel/CI do not need GitHub registry auth); CSP build loader applied for optional Freighter import helper |
| `@stellar/stellar-sdk` | `^13.1.0` (with `overrides.toml = "5.0.1"`) |
| `@stellar/freighter-api` | `^4.0.0` |
| Vitest / RTL / jsdom | Vitest `^5.1.2`, RTL `^16.2.0`, jsdom `^26.0.0` |
| Playwright | `^1.66.0`, Chromium |
| Dependency audit | `npm audit --audit-level=high` / `npm audit --omit=dev`: 0 vulnerabilities (2026-12-16) |

## Contract compatibility

- Target network defaults to Stellar Testnet (`Test SDF Network ; September 2015`).
- Verified deployment manifest: `contracts/deployed-testnet.json` (contract `CD5GHPYFX6KIJINTOTEC2VWXRO5SLLNIHA5FS3HXQEHHTQ5K5A67KLPS`, schema/ABI version `1` / `1.0.0`, native XLM SAC `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`, decimals `7`).
- The app targets the contract surface exposed by `heirvault-sdk` 0.1.0: `createVault`, `deposit`, `addBeneficiary`, `updateBeneficiary`, `removeBeneficiary`, `addGuardian`, `removeGuardian`, `setGuardianThreshold`, `guardianApprove`, `checkIn`, `activateVault`, `cancelVault`, `withdraw`, `claim` and read helpers (`getVault`, `getClaim`, `getAssetBalance`, beneficiary index, schema version, vault count).
- Contract errors and SDK phases are surfaced through the app's mapped error/transaction states; no frontend state is treated as authorization.
- `NEXT_PUBLIC_USDC_CONTRACT_ID`, `NEXT_PUBLIC_USDC_SYMBOL` and `NEXT_PUBLIC_USDC_DECIMALS` allow configuring the asset SAC shown by the UI; the defaults describe Testnet native XLM.

## Environment compatibility

- All configuration is build-time `NEXT_PUBLIC_*`; see `.env.example` and README.
- `NEXT_PUBLIC_ENABLE_DEV_FIXTURES` defaults to `false`. Local fixture mode is used only when no contract is configured and the flag is explicitly `true`.
- `NEXT_PUBLIC_ENABLE_ERROR_REPORTING` defaults to `true` in production defaults and can be set to `false` to disable sanitized client error reports to `/api/client-errors`.
- Contract id and numeric config validation runs through `getContractConfigProblems`; invalid values surface warnings/banners and produce `not-configured` transaction states rather than fake success.
- All routes render dynamically (`ƒ`) so per-request CSP nonces can be attached; preserve `connection()` in the root layout and the proxy nonce flow when adding routes.

## Wallet compatibility

- Freighter via `@stellar/freighter-api` is the supported wallet.
- Writes require a connected wallet whose network matches the configured network passphrase; mismatches are blocked in preflight and flagged persistently.

## Known limitations

- Guardian discovery has no on-chain reverse index; share the `/vault/[id]` link.
- Partial deployments are resumable while the pending setup marker remains in browser storage; if browser storage is cleared, the created vault still exists on-chain and can be configured manually from `/vault/[id]`.
- Local labels, descriptions and transaction history are browser-storage overlay data only.
- No cross-browser E2E matrix, automated accessibility audit or load/performance lab suite is included yet.
- Client error diagnostics are logged to hosting runtime logs through a same-origin route with no third-party monitoring dashboard; configure log drains/alerts if needed.
