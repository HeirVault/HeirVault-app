# SoroWill Frontend Benchmark

## Benchmark source

Reference: <https://github.com/SoroWill/sorowill-app> (inspected directly from the repository files/site during this review; no SoroWill files are copied into this repository). HeirVault remains an independent Next.js application wired to its own Soroban contract and `heirvault-sdk`.

## Observed characteristics

| Dimension | SoroWill | HeirVault-app |
|---|---|---|
| Framework | Next.js 16 App Router, React, strict TypeScript | Next.js 16 App Router (Turbopack, proxy middleware), React 19, strict TypeScript |
| Styling | Tailwind CSS 3 with design tokens (`will-purple #4F46E5`, `will-dark #1E1B4B`, `will-light #EEF2FF`) | Tailwind CSS 3 with `hv-*` tokens and shared UI primitives |
| Chain integration | `@sorowill/sdk`, Soroban RPC | Official `heirvault-sdk` vendored tarball, Soroban RPC reads/writes, CSP-safe SDK build loader |
| Wallet | Freighter | Freighter (`@stellar/freighter-api`) with network guard, copy/explorer/refresh controls |
| Routes | `/`, `/dashboard`, `/will/new`, `/will/[id]`, `/inherit/[id]`, `/verify/[id]` | `/`, `/dashboard`, `/vault/new`, `/vault/[id]`, `/beneficiaries`, `/inherit/[id]`, `/verify`, `/verify/[id]`, plus how-it-works/security/faq/docs/privacy/terms and sanitized `/api/client-errors` |
| Internationalization | `next-intl` with en/es, locale detection and language selector | English only |
| Reminders/notifications | Resend emails, Vercel KV, GitHub Actions cron with `CRON_SECRET` | None — reminders are user-driven; no email collection or server store |
| API hardening | API route rate limiting | Single same-origin diagnostic sink `/api/client-errors` with origin/content-type/4 KB validation and no-store; redacts keys/hashes; all chain reads/writes still go directly from browser to Soroban RPC/Freighter |
| Security posture | Not benchmarked in this review | Strict per-request nonce CSP (no `'unsafe-eval'`), HSTS/security headers, sanitized runtime diagnostics, 0 audit vulnerabilities |
| Partial deployment recovery | Not benchmarked in this review | Persisted pending setup + idempotent chain-diff resume from wizard and `/vault/[id]` |
| Documentation/demo tooling | Storybook and component stories | Architecture/component inventory, public docs/FAQ/security/privacy/terms pages, no Storybook |
| Testing/CI | Unit/component tests and CI | 216 Vitest/RTL/jsdom tests (3 opt-in skipped), Playwright Chromium Testnet lifecycle E2E (2/2, vault #16), 36-case responsive/accessibility smoke, CI with dependency audit and manual E2E workflow |
| Node runtime | Node 20 (`.nvmrc`) | Node 22 (`.nvmrc`, `engines >=22.12.0`), CI `node-version-file` |

## HeirVault parity strengths

- Complete on-chain write coverage through the official SDK client: create, deposit, beneficiary add/update/remove, guardian add/remove, threshold, guardian approval, check-in, activation, cancel, withdraw, claim.
- Honest transaction pipeline: simulate → wallet sign → submit → RPC confirmation; success is shown only with a confirmed hash; partial deployment failures report the created vault id and can be resumed idempotently.
- Owner operations beyond SoroWill's observed surface: withdraw after cancellation and on-chain beneficiary management (`/beneficiaries`).
- Public, wallet-free verification and beneficiary index discovery from the dashboard.
- Persistent wrong-network warning and write preflight gating.
- Explicit privacy/security/terms disclosures, strict CSP/headers and sanitized same-origin diagnostics.
- Repeatable real Testnet browser lifecycle test with evidence artifacts and live deployment verification.

## Gaps and deliberate differences

1. **Internationalization:** HeirVault has no `next-intl`/locale switcher. Adding i18n is a parity enhancement but would require routing/copy refactor; not required for the current English product.
2. **Email reminders / cron:** HeirVault is intentionally non-custodial and serverless; it does not collect emails or store user data in Vercel KV. Reminder notifications would require backend infrastructure and a privacy review.
3. **Storybook:** No Storybook stories; component coverage is via tests and shared primitives. This is a documentation/developer-experience gap, not a user-facing blocker.
4. **Alerting/observability:** HeirVault uses runtime-log diagnostics rather than Resend/KV workflows or a third-party error dashboard; configure hosting log drains/alerts if needed.
5. **SoroWill-style visual branding:** HeirVault uses its own `hv-*` design system; it does not copy SoroWill brand assets or copy.
6. **Cross-browser/accessibility audits:** HeirVault's automated browser evidence remains Chromium-based without axe/Lighthouse or a formal cross-browser matrix.

## Conclusion

HeirVault matches or exceeds SoroWill on chain-write breadth, transaction honesty, partial-deployment recovery, public verification, privacy/security disclosure and Testnet browser verification, and now shares the Next.js 16 line with a clean dependency audit. It trails SoroWill on localization, email reminder infrastructure and Storybook/demo tooling; those are documented follow-ups rather than missing core vault functionality or production blockers.
