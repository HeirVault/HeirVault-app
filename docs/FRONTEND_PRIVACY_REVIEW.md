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
| Private keys / seed phrases | Never requested, read, stored, logged, or transmitted | Never |

## Controls verified in source

- No seed phrase or private key fields exist in the UI; the wallet modal and security copy state that only public addresses/signatures are requested (`src/components/wallet/WalletModal.tsx`, `StepConfirm.tsx`).
- Private keys are held only by the Freighter wallet extension; `src/lib/stellar/wallet.ts` uses Freighter's public API and `signTransaction` request.
- No analytics, telemetry, tracking pixels, advertising SDKs, or third-party scripts are configured in `src/` or `next.config.ts`.
- No `dangerouslySetInnerHTML`, `eval`, or raw HTML injection sink is used; React escapes rendered strings.
- The only browser storage writes are:
  - `heirvault.wallet.adapter` (adapter id string)
  - `heirvault.vaults.v1` (vault overlay JSON)
  - E2E-only key `hv.e2e.rejectNextSign` used by the test shim in the browser test context
- Errors displayed in `TxStatus` come from mapped SDK/contract errors; page error logging in `src/app/error.tsx` logs only the route error object to the developer console, not wallet secrets.
- External links use `rel="noreferrer"` and only open explorer/Stellar/wallet/GitHub URLs derived from public config or constants.
- Privacy page in the app (`/privacy`) accurately discloses the above categories.

## Data minimization

- On-chain writes transmit only contract inputs (addresses, basis points, amounts, activation parameters, vault ids). Local labels/relationships/emails are not submitted to the contract (the UI does not collect emails in the wizard).
- `NEXT_PUBLIC_*` variables are public build-time configuration; `.env.example` warns against secrets and `.gitignore` excludes local env files. No API keys or privileged credentials are used by the frontend.

## Retention and user control

- Clearing browser storage removes the local overlay and drafts; on-chain vault state remains public on the ledger by design.
- Wallet adapter preference can be removed by disconnecting (the app removes the local storage key).
- Public verification (`/verify/[id]`) works without a wallet and renders only public chain state.

## Residual risks and recommendations

1. **Local overlay is plaintext in localStorage.** Anyone with access to the browser profile/device can read vault labels and beneficiary notes. Do not store sensitive personal data in labels/descriptions. A future enhancement could encrypt local notes or use an explicit clear-local-data control.
2. **Public blockchain data is permanent.** Beneficiary/guardian addresses and allocations are public on Testnet/Mainnet. Users should use addresses they are comfortable exposing.
3. **Third-party endpoints.** The configured RPC, Horizon, explorer and wallet extension see requests and public addresses; production deployments should use trusted providers and disclose them in deployment docs.
4. **Shared devices.** Wallet disconnect clears app state but does not revoke extension authorization; users should lock their wallet extension.
5. **No backend account system.** There is no account recovery or server-side data deletion because there is no server-side user data store.
