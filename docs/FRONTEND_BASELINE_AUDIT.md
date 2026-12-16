# Frontend Baseline Audit

## Scope and method

Repository: `HeirVault-app` only. The baseline was inspected through the existing source tree, package scripts, README, route files, hooks, domain library, and existing tests. No contracts or SDK repository files were modified.

Commands run against the transformed tree for verification are recorded in [FRONTEND_TEST_REPORT.md](FRONTEND_TEST_REPORT.md); Testnet results come from the real Playwright run recorded in `docs/frontend-e2e-evidence.json` and `docs/frontend-playwright-results.json`.

## Baseline findings

| Area | Baseline condition | Impact |
|---|---|---|
| Documentation | README described a restored-commit snapshot and claimed a single-transaction deployment | Operational and product copy was stale/misleading |
| Write layer | `useVault` built raw contract operations in the frontend | Diverged from the official SoroZen/Soroban SDK surface and duplicated ABI logic |
| Owner actions | No UI to withdraw remaining funds after cancellation or edit beneficiaries on an existing vault | Contract capabilities were unreachable from the product |
| Beneficiary flow | Claim page existed, but no beneficiary index discovery from the dashboard | Beneficiaries needed to already know a vault link |
| Guardian flow | Approval panel existed, but no clear guardian discovery path or shared-link explanation | Guardians could not reliably find their vault |
| Wallet UX | Connect/disconnect existed; no session refresh, no copy/explorer actions, no persistent wrong-network banner | Users could get stuck on stale authorization or wrong network |
| Dashboard | Basic stat cards; missing per-asset totals, guardian/claim metrics, recent activity and scoped vault listing | Dashboard under-reported real state and could show all vaults when disconnected |
| Public pages | No FAQ, docs, security, privacy, terms, or how-it-works pages; footer/navigation were sparse | Missing trust, education and transparency surfaces |
| Transaction UX | Basic status existed; partial deployment failures could contradict "nothing changed" copy; deploy link could keep the local draft id | Misleading failure state and broken post-deploy link |
| Wizard copy | Copy claimed deployment and deposit were a single transaction | False representation of multi-transaction contract flow |
| Tests | Unit tests covered calculations/validation/decoding; limited component coverage; E2E suite was not validated against Testnet in this session | Important flows were unverified in a real browser |
| CI | Typecheck/lint/test/build only; no manual Testnet E2E workflow, cache or concurrency controls | Testnet verification was not reproducible in CI |
| Environment defaults | Example enabled development fixtures by default | Unsafe default for production deployments |
| Dependency health | `npm audit --omit=dev` reported advisories in transitive production dependencies | Security follow-up required (see security review) |

## What was changed

1. Migrated all on-chain writes to official `heirvault-sdk` client methods, including new withdraw and beneficiary edit/remove/add actions.
2. Added `WithdrawPanel` and `BeneficiaryManager` with validation, confirmations, in-flight guards and honest status.
3. Added dashboard metrics, recent activity and beneficiary assignment discovery via SDK index reads; scoped vault listing to connected address.
4. Added wallet refresh/copy/explorer actions and persistent wrong-network warnings; added environment/config banners to `/vault/new`.
5. Added public content pages, improved landing/nav/footer, and rewrote README plus architecture/compatibility/release docs.
6. Corrected multi-transaction deployment copy, added on-chain vault link id propagation, and made partial failure messaging honest.
7. Extended component tests and updated manifest/live-read tests; validated and fixed browser E2E against Stellar Testnet.
8. Hardened CI (Node version file, npm cache, read-only permissions, concurrency, manual Testnet E2E job with evidence upload) and changed the example fixture default to `false`.

## Remaining baseline limitations carried forward

- Guardian discovery has no on-chain reverse index; it uses a shared vault link.
- Local labels/relationships/history are browser-storage overlay data and are not recovered from chain.
- Cross-browser, automated accessibility-audit and load/performance suites are follow-up test investments; current evidence is Chromium responsive smoke + Testnet lifecycle E2E.

## Follow-up hardening completed (2026-12-16)

- Partial deployment resume is now implemented idempotently from the wizard and `/vault/[id]` using persisted pending setup and chain-state diffing.
- Production dependency advisories were cleared by upgrading to Next.js 16.5.2/React 19.3.1/Vitest 5.1.2 and resolving the `toml` override; audit now reports 0 vulnerabilities.
- Strict per-request nonce CSP and security headers are configured in-app and verified live, with a privacy-safe same-origin client error monitoring route.
- Mobile overflow from wide tables was fixed by explicit `grid-cols-1` base tracks; 36/36 responsive/accessibility smoke checks pass.
- Playwright Testnet E2E revalidated on vault #16 (14 confirmed transactions, 14/14 checks) and fresh Vercel production deployment verified live.
