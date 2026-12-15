# Compatibility

## Runtime and toolchain

| Component | Supported / verified version |
|---|---|
| Node.js | 20+ (`.nvmrc` pins 20; `engines.node` `>=20`) |
| Package manager | npm with committed `package-lock.json` |
| Next.js | `^15.5.27` (App Router, React 19) |
| React | `19.0.0` |
| TypeScript | `^5.7.3`, strict mode |
| Tailwind CSS | `^3.4.17` |
| `heirvault-sdk` | Vendored `vendor/heirvault-sdk-0.1.0.tgz` (`file:` dependency so Vercel/CI do not need GitHub registry auth) |
| `@stellar/stellar-sdk` | `^13.1.0` |
| `@stellar/freighter-api` | `^4.0.0` |
| Vitest / RTL / jsdom | Vitest `^3.0.4`, RTL `^16.2.0`, jsdom `^26.0.0` |
| Playwright | `^1.66.0`, Chromium |

## Contract compatibility

- Target network defaults to Stellar Testnet (`Test SDF Network ; September 2015`).
- Verified deployment manifest: `contracts/deployed-testnet.json` (contract `CD5GHPYFX6KIJINTOTEC2VWXRO5SLLNIHA5FS3HXQEHHTQ5K5A67KLPS`, schema/ABI version `1` / `1.0.0`, native XLM SAC `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`, decimals `7`).
- The app targets the contract surface exposed by `heirvault-sdk` 0.1.0: `createVault`, `deposit`, `addBeneficiary`, `updateBeneficiary`, `removeBeneficiary`, `addGuardian`, `removeGuardian`, `setGuardianThreshold`, `guardianApprove`, `checkIn`, `activateVault`, `cancelVault`, `withdraw`, `claim` and read helpers (`getVault`, `getClaim`, `getAssetBalance`, beneficiary index, schema version, vault count).
- Contract errors and SDK phases are surfaced through the app's mapped error/transaction states; no frontend state is treated as authorization.
- `NEXT_PUBLIC_USDC_CONTRACT_ID`, `NEXT_PUBLIC_USDC_SYMBOL` and `NEXT_PUBLIC_USDC_DECIMALS` allow configuring the asset SAC shown by the UI; the defaults describe Testnet native XLM.

## Environment compatibility

- All configuration is build-time `NEXT_PUBLIC_*`; see `.env.example` and README.
- `NEXT_PUBLIC_ENABLE_DEV_FIXTURES` defaults to `false`. Local fixture mode is used only when no contract is configured and the flag is explicitly `true`.
- Contract id and numeric config validation runs through `getContractConfigProblems`; invalid values surface warnings/banners and produce `not-configured` transaction states rather than fake success.

## Wallet compatibility

- Freighter via `@stellar/freighter-api` is the supported wallet.
- Writes require a connected wallet whose network matches the configured network passphrase; mismatches are blocked in preflight and flagged persistently.

## Known limitations

- Guardian discovery has no on-chain reverse index; share the `/vault/[id]` link.
- Deployment is a sequence of signed transactions; a mid-way failure leaves the created vault on-chain and reports its numeric id, but automatic resume of remaining setup steps is not implemented.
- Local labels, descriptions and transaction history are browser-storage overlay data only.
- Dependency advisories remain in transitive production packages and dev tooling; see `FRONTEND_SECURITY_REVIEW.md`.
