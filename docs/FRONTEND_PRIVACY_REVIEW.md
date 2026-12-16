# Frontend Privacy Review

## Data categories

| Data | Where it lives | Sent to whom |
|---|---|---|
| Wallet public address | Browser memory; Freighter session; rendered in UI; included in RPC simulations/transactions | Stellar RPC/Horizon, contract, explorer only when user opens a link |
| Vault on-chain data (owner, beneficiaries, allocations, guardians, status, approvals, claims, balance) | Soroban contract; simulated via RPC reads | Stellar RPC |
| Local overlay: vault name, description, beneficiary label/relationship, guardian label/role, transaction history | Browser `localStorage` under `heirvault.vaults.v1` | Not transmitted by the app |
| Wallet adapter preference | Browser `localStorage` under `heirvault.wallet.adapter` | Not transmitted |
| Form drafts | React state; saved to local storage as a draft vault when advancing to confirm | Not transmitted until deployment |
| Transaction signatures | Produced inside the wallet extension; public transaction envelope returned to app | Submitted to Soroban RPC |
| Sanitized client diagnostics | Generated in browser on route errors and global error/unhandled rejection events; posted to same-origin `/api/client-errors` when reporting is enabled | Hosting runtime logs only (no third-party service) |
| Private keys / seed phrases | Never requested, read, stored, logged, or transmitted | Never |

## Controls verified in source

- No seed phrase or private key fields exist in the UI; the wallet modal and security copy state that only public addresses/signatures are requested (`src/components/wallet/WalletModal.tsx`, `StepConfirm.tsx`).
- Private keys are held only by the Freighter wallet extension; `src/lib/stellar/wallet.ts` uses Freighter's public API and `signTransaction` request.
- No analytics, telemetry, tracking pixels, advertising SDKs, or third-party scripts are configured in `src/` or `next.config.ts`.
- No `dangerouslySetInnerHTML`, `eval`, or raw HTML injection sink is used; React escapes rendered strings.
- The only browser storage writes are:
  - `heirvault.wallet.adapter` (adapter id string)
  - `heirvault.vaults.v1` (vault overlay JSON, including pending setup state if deployment was interrupted)
  - E2E-only key `hv.e2e.rejectNextSign` used by the test shim in the browser test context
- Client error diagnostics are privacy-constrained:
  - `src/lib/monitoring.ts` redacts 56-character Stellar keys (`G`/`C`/`S` prefixes), 64-hex transaction/ledger hashes, and control characters; collapses whitespace; truncates messages to 500 characters and paths to 200 characters.
  - Reports contain `source`, sanitized `message`, sanitized `path`, optional `digest` and `occurredAt` only. No stack trace, wallet address, balance, labels, form values or local storage contents are included.
  - Duplicate reports are deduped up to 20 per session; delivery uses `sendBeacon` with a same-origin `fetch(..., { keepalive: true, credentials: "same-origin" })` fallback.
  - `src/app/api/client-errors/route.ts` validates same-origin `Origin`/host, JSON content type and a 4 KB body limit before logging `[heirvault-client-error]` JSON to hosting runtime logs; it returns 204 and `Cache-Control: no-store`. Cross-origin requests return 403.
  - The route error boundary (`src/app/error.tsx`) shows users only a reference digest, not raw error text or stack traces, and reports through the sanitizer.
  - Reporting is gated by `NEXT_PUBLIC_ENABLE_ERROR_REPORTING=true`; set it to `false` to disable client reporting entirely.
- External links use `rel="noreferrer"` and only open explorer/Stellar/wallet/GitHub URLs derived from public config or constants.
- Privacy page in the app (`/privacy`) discloses local storage, public chain data, sanitized same-origin diagnostics and third-party RPC/Horizon/explorer interactions.

## Data minimization

- On-chain writes transmit only contract inputs (addresses, basis points, amounts, activation parameters, vault ids). Local labels/relationships/emails are not submitted to the contract (the UI does not collect emails in the wizard).
- `NEXT_PUBLIC_*` variables are public build-time configuration; `.env.example` warns against secrets and `.gitignore` excludes local env files. No API keys or privileged credentials are used by the frontend.
- Client diagnostics are only transmitted when an error occurs, only to the same origin, and only after redaction/truncation; there is no continuous analytics stream.

## Retention and user control

- Clearing browser storage removes the local overlay and drafts; on-chain vault state remains public on the ledger by design.
- Wallet adapter preference can be removed by disconnecting (the app removes the local storage key).
- Public verification (`/verify/[id]`) works without a wallet and renders only public chain state.
- Client error log retention is controlled by the hosting provider's runtime-log retention settings; no user account or server-side profile store exists.
- Setting `NEXT_PUBLIC_ENABLE_ERROR_REPORTING=false` at build time disables client error reporting for a deployment.

## Residual risks and recommendations

1. **Local overlay is plaintext in localStorage.** Anyone with access to the browser profile/device can read vault labels and beneficiary notes. Do not store sensitive personal data in labels/descriptions. A future enhancement could encrypt local notes or use an explicit clear-local-data control.
2. **Public blockchain data is permanent.** Beneficiary/guardian addresses and allocations are public on Testnet/Mainnet. Users should use addresses they are comfortable exposing.
3. **Third-party endpoints.** The configured RPC, Horizon, explorer and wallet extension see requests and public addresses; production deployments should use trusted providers and disclose them in deployment docs.
4. **Hosting runtime logs.** Sanitized client error entries contain a route path and truncated error message; ensure runtime-log access is restricted and retention matches your policy. Stellar keys/hashes and control characters are redacted before sending.
5. **Shared devices.** Wallet disconnect clears app state but does not revoke extension authorization; users should lock their wallet extension.
6. **No backend account system.** There is no account recovery or server-side data deletion because there is no server-side user data store; runtime logs are operational diagnostics only.
