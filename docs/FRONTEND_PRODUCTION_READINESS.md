# Frontend Production Readiness

## Evidence summary

Verified on 2026-12-15 in `HeirVault-app` only:

- `npm run verify`: typecheck, ESLint and Vitest all pass — 18 files, 197 tests passed, 3 opt-in live tests skipped, 0 failures.
- `npm run build`: production build passes with documented Testnet env (Next.js 15.5.31, 14 static pages; route sizes in `FRONTEND_TEST_REPORT.md`).
- `npm run test:e2e`: **2/2 Playwright real-browser Testnet tests pass** (3.2 m) — 14 signed/confirmed Testnet transactions on vault #13, 14/14 evidence checks, owner wizard/deploy/deposit/check-in, rejected signature, premature activation rejection, unauthorized beneficiary restrictions, independent guardian approvals, permissionless keeper activation, both beneficiaries' exact claims, final Completed/zero balance, plus wrong-network warning and signing block. Evidence: `docs/frontend-e2e-evidence.json`, `docs/frontend-playwright-results.json`.
- Responsive/runtime check on the production build: 9 routes × 3 viewports (375, 768, 1440) = 27 checks, zero horizontal overflow, zero page errors, semantic heading/main/label checks and first-Tab skip-link pass.
- Live Vercel URL check (2026-12-15, deployment from commit `878c98a`): `https://heir-vault-app.vercel.app` returns 200 and shows `Connected to Stellar Testnet` with contract `CD5GHPYFX6KIJINTOTEC2VWXRO5SLLNIHA5FS3HXQEHHTQ5K5A67KLPS` (no "not configured" state). Browser verification of `/` and `/verify/13` returned 200 with zero page errors; vault #13 rendered as `Completed` from the configured Testnet source. Vercel CLI/API authentication was unavailable, so the configuration is supplied by the committed public `.env.production` defaults; Vercel project env vars would override them when authenticated and set.

## Readiness matrix

| Area | Status | Evidence / gap |
|---|---|---|
| Build, typecheck, lint, unit/component tests | Ready | `npm run verify`, `npm run build` pass |
| Official SDK write boundary | Ready | All writes via `HeirVaultClient` methods in `src/lib/sdk/heirvault.ts`; no raw contract ops in components |
| Chain reads / error mapping | Ready | Decoders handle page `{items, meta}`, preserve contract error code 2; unit tests + Testnet |
| Owner journey | Ready (Testnet verified) | Wizard 8 steps + deploy, top-up, check-in, failure handling; Testnet E2E |
| Guardian journey | Ready (Testnet verified) | Shared vault link, independent wallet approvals; E2E 2 approvals recorded; no on-chain reverse index |
| Beneficiary journey | Ready (Testnet verified) | Dashboard index discovery, shared `/inherit/[id]`, exact claims; E2E both claims verified |
| Keeper/public verification | Ready (Testnet verified) | Permissionless activation by independent keeper; wallet-free `/verify/[id]` |
| Wallet integration | Ready | Freighter adapter, copy/explorer/refresh/disconnect, persistent wrong-network alert + preflight block verified E2E |
| Activation/claim honesty | Ready | Status remains Active/Grace until `activate_vault`; claims only after on-chain Activated; tested |
| Responsive layout | Ready (smoke) | 27 viewport checks pass after header/contract-id wrapping fixes; Desktop Chrome E2E; no Safari/Firefox run |
| Accessibility | Baseline | Semantic landmarks/headings/labels, skip link, focus-visible, reduced-motion, dialog focus/trap; no axe/Lighthouse audit or screen-reader run |
| Security review | Documented with residual advisories | `FRONTEND_SECURITY_REVIEW.md`; 4 high/1 moderate production audit advisories remain (Next nested postcss, SDK toml); dev tooling advisories |
| Privacy review | Documented | Local overlay plaintext only, no analytics/backend; `FRONTEND_PRIVACY_REVIEW.md` |
| Documentation | Complete | README, architecture, cleanup, baseline, security, privacy, test, deployment, readiness, compatibility, release, benchmark, evidence JSON |
| Deployment configuration | Deployed and live-verified | Fresh production deployment from `878c98a` serves configured Testnet UI; `.env.production` supplies public defaults; Vercel project env vars not set because CLI/API auth unavailable |
| CI | Configured | verify on push/PR; manual Testnet E2E workflow with evidence artifacts |
| Error monitoring / CSP | Not configured | No Sentry/telemetry; security headers/CSP must be set at hosting/CDN layer |
| Dependency health | Residual risk | Non-breaking audit fix applied; residual high advisories require breaking Next 16 upgrade or upstream SDK dependency update |

## Remaining blockers / limitations

1. **Vercel project env vars not set via API:** live deployment is configured through committed public `.env.production` defaults and verified live. Because no Vercel CLI/API credentials exist in this environment, dashboard/CLI env vars were not written; set them when authenticated if provider-side configuration management is required (they override `.env.production`).
2. **Residual dependency advisories:** Next 15 nested `postcss` high (fix requires Next 16), transitive `toml` under `@stellar/stellar-sdk` high (no fix; upstream SDK update), dev-only Vitest/tinypool advisories. No known runtime exploit in current usage; tracked in security review.
3. **No production error monitoring or CSP/security headers:** configure hosting/CDN headers and decide on privacy-compatible monitoring before real-user production use.
4. **Partial multi-transaction deployment:** failure reports created vault id and hash, but the wizard does not automatically resume remaining setup steps.
5. **Guardian discovery:** relies on shared vault link; no on-chain reverse index.
6. **Local overlay data:** labels/relationships/tx history are plaintext browser storage only.
7. **Feature gaps vs SoroWill:** no internationalization, email reminders/backend cron, or Storybook; intentionally no backend/email collection in current privacy stance.
8. **Test coverage gaps:** E2E proves the main lifecycle + wrong-network; no cross-browser matrix, automated accessibility audit, or load/performance lab testing; responsive check is Chromium viewport smoke.

## Verdict

**FUNCTIONAL TESTNET FRONTEND**

Justification: the transformed frontend builds cleanly, passes 197 unit/component tests, passes a real-browser Playwright lifecycle against the deployed Stellar Testnet contract with independent owner/guardian/keeper/beneficiary actors (14 real transaction hashes, exact claim/balance checks), passes 27 responsive/keyboard/landmark smoke checks with zero overflow or page errors, and the fresh Vercel production deployment is live-verified configured against Testnet vault #13. It is not rated **PRODUCTION READY** because Vercel project-level env vars were not set through the API (public `.env.production` defaults are used instead), production security headers/error monitoring are not configured, and residual high dependency advisories remain in transitive packages.
