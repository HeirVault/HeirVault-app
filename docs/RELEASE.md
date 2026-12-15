# Release Notes — Frontend Transformation

## Highlights

- **Official SDK everywhere:** all on-chain writes go through `heirvault-sdk` (`HeirVaultClient`), including new owner withdraw and beneficiary add/update/remove management.
- **Complete owner operations:** withdraw remaining funds after cancellation, manage beneficiaries on-chain from `/beneficiaries`, top up, check in, cancel and activate.
- **Beneficiary and guardian journeys:** dashboard beneficiary assignment discovery via SDK index reads; shared vault-link guardian approval; claim flow shows eligibility and confirmation.
- **Honest transactions:** preflight network/config/wallet checks, simulate → sign → submit → confirm phases, confirmed hash only on success, partial deployment failure reports the created vault id and preserved hash.
- **Wallet robustness:** copy address, explorer link, session refresh, disconnect, persistent wrong-network warning.
- **Dashboard and transparency:** scoped vault listing, per-asset totals, guardian/claim metrics, recent activity, transaction history; public pages for how-it-works, security, FAQ, docs, privacy and terms.
- **Public verification:** wallet-free `/verify/[id]` chain-state view.
- **Testing and operations:** expanded component tests, Playwright real-browser Testnet lifecycle suite with evidence JSON, production build, CI with Node version file/cache/concurrency and manual Testnet E2E workflow.
- **Safer defaults:** `.env.example` disables development fixtures; README, architecture, compatibility, security and privacy docs updated.

## Breaking/behavioral changes

- Contract writes now require a configured contract id, connected wallet and matching network; otherwise the UI returns `not-configured`/preflight errors instead of attempting raw operations.
- New-vault deployment is explicitly presented as sequential wallet-signed transactions (create, beneficiaries, guardians, threshold, deposit), not a single transaction.
- Failed transaction copy no longer promises "nothing changed on-chain" because partial deployment can leave a created vault; the failure state includes the created vault id when known.
- `NEXT_PUBLIC_ENABLE_DEV_FIXTURES` default in `.env.example` is now `false`.

## Upgrade notes

- Run `npm install` (uses vendored SDK tarball) and `npm run verify`.
- Reconfigure hosting environment variables from the README deployment list; leave `NEXT_PUBLIC_ENABLE_DEV_FIXTURES=false` in production.
- For local UI demos without a contract, set `NEXT_PUBLIC_ENABLE_DEV_FIXTURES=true` explicitly.

## Verification

See `FRONTEND_TEST_REPORT.md` for exact commands, unit/component/lint/typecheck/build results, and real Testnet Playwright evidence in `docs/frontend-e2e-evidence.json` and `docs/frontend-playwright-results.json`.
