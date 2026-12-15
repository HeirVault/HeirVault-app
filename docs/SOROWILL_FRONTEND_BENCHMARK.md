# SoroWill Frontend Benchmark

## Benchmark source

Reference: <https://github.com/SoroWill/sorowill-app> (inspected directly from the repository files/site during this review; no SoroWill files are copied into this repository). HeirVault remains an independent Next.js application wired to its own Soroban contract and `heirvault-sdk`.

## Observed SoroWill characteristics

| Dimension | SoroWill | HeirVault-app |
|---|---|---|
| Framework | Next.js 16 App Router, React, strict TypeScript | Next.js 15 App Router, React 19, strict TypeScript |
| Styling | Tailwind CSS 3 with design tokens (`will-purple #4F46E5`, `will-dark #1E1B4B`, `will-light #EEF2FF`) | Tailwind CSS 3 with `hv-*` tokens and shared UI primitives |
| Chain integration | `@sorowill/sdk`, Soroban RPC | Official `heirvault-sdk` vendored tarball, Soroban RPC reads/writes |
| Wallet | Freighter | Freighter (`@stellar/freighter-api`) with network guard, copy/explorer/refresh controls |
| Routes | `/`, `/dashboard`, `/will/new`, `/will/[id]`, `/inherit/[id]`, `/verify/[id]` | `/`, `/dashboard`, `/vault/new`, `/vault/[id]`, `/beneficiaries`, `/inherit/[id]`, `/verify`, `/verify/[id]`, plus how-it-works/security/faq/docs/privacy/terms |
| Internationalization | `next-intl` with en/es, locale detection and language selector | English only |
| Reminders/notifications | Resend emails, Vercel KV, GitHub Actions cron with `CRON_SECRET` | None — reminders are user-driven; no email collection or server store |
| API hardening | API route rate limiting | No API routes; all reads/writes go directly from browser to Soroban RPC/Freighter |
| Documentation/demo tooling | Storybook and component stories | Architecture/component inventory, public docs/FAQ/security/privacy/terms pages, no Storybook |
| Testing/CI | Unit/component tests and CI | Vitest/RTL/jsdom tests, Playwright Chromium Testnet lifecycle E2E, CI with manual E2E workflow |
| Node runtime | Node 20 (`.nvmrc`) | Node 20 (`.nvmrc`, `engines`), CI `node-version-file` |

## HeirVault parity strengths

- Complete on-chain write coverage through the official SDK client: create, deposit, beneficiary add/update/remove, guardian add/remove, threshold, guardian approval, check-in, activation, cancel, withdraw, claim.
- Honest transaction pipeline: simulate → wallet sign → submit → RPC confirmation; success is shown only with a confirmed hash; partial deployment failures report the created vault id.
- Owner operations beyond SoroWill's observed surface: withdraw after cancellation and on-chain beneficiary management (`/beneficiaries`).
- Public, wallet-free verification and beneficiary index discovery from the dashboard.
- Persistent wrong-network warning and write preflight gating.
- Explicit privacy/security/terms disclosures and local-overlay explanation.
- Repeatable real Testnet browser lifecycle test with evidence artifacts.

## Gaps and deliberate differences

1. **Internationalization:** HeirVault has no `next-intl`/locale switcher. Adding i18n is a parity enhancement but would require routing/copy refactor; not required for the current English product.
2. **Email reminders / cron:** HeirVault is intentionally non-custodial and serverless; it does not collect emails or store user data in Vercel KV. Reminder notifications would require backend infrastructure and a privacy review.
3. **Storybook:** No Storybook stories; component coverage is via tests and shared primitives. This is a documentation/developer-experience gap, not a user-facing blocker.
4. **API routes and rate limiting:** HeirVault has no backend API routes, so server-side rate limiting is not applicable. RPC providers rate-limit at their own boundary.
5. **Framework version:** SoroWill uses Next.js 16; HeirVault stays on the tested Next.js 15 line. Upgrading is tracked with dependency security follow-up.
6. **SoroWill-style visual branding:** HeirVault uses its own `hv-*` design system; it does not copy SoroWill brand assets or copy.

## Conclusion

HeirVault meets or exceeds SoroWill on chain-write breadth, transaction honesty, public verification, privacy disclosure and Testnet browser verification. It trails SoroWill on localization, email reminder infrastructure and Storybook/demo tooling; those are documented follow-ups rather than missing core vault functionality.
