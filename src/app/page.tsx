import Link from "next/link";

import { StatusBanners } from "@/components/layout/StatusBanners";
import { NetworkBadge } from "@/components/wallet/NetworkBadge";
import { Card, CardBody } from "@/components/ui/Card";

const FEATURES = [
  {
    title: "Self-custodial vaults",
    body: "Your assets stay in a Soroban contract that you alone control. HeirVault never holds keys or funds.",
  },
  {
    title: "Liveness check-ins",
    body: "A scheduled check-in keeps the vault dormant. Miss it, and a grace period starts before anything moves.",
  },
  {
    title: "Exact beneficiary shares",
    body: "Allocations are stored in basis points and must total exactly 100% — enforced in the UI and in the contract.",
  },
  {
    title: "Guardian thresholds",
    body: "Optionally require a set of trusted Stellar accounts to approve activation before heirs can claim.",
  },
  {
    title: "Transparent verification",
    body: "Anyone can inspect a vault's public data and its Stellar transaction history without connecting a wallet.",
  },
  {
    title: "Honest by design",
    body: "The interface never reports a transaction as confirmed unless the network said so. No simulated success.",
  },
];

const STEPS = [
  { step: "01", title: "Connect", body: "Link a Stellar wallet. Your address becomes the vault owner." },
  { step: "02", title: "Configure", body: "Pick the asset, name your beneficiaries and their exact shares." },
  { step: "03", title: "Protect", body: "Set check-in intervals, grace periods and optional guardians." },
  { step: "04", title: "Release", body: "When your conditions are met, beneficiaries claim their share." },
];

const LIFECYCLE = [
  {
    title: "Active",
    body: "Assets are deposited in the contract. The owner checks in before each deadline; heirs and guardians cannot claim or move funds.",
  },
  {
    title: "Grace period",
    body: "A missed check-in starts a recovery window. The owner can still check in to reset the vault, or cancel and withdraw.",
  },
  {
    title: "Activated",
    body: "Once the grace period or guardian threshold (or both) is satisfied, anyone can trigger activation and the balance snapshot opens claims.",
  },
  {
    title: "Completed",
    body: "Each beneficiary claims their exact share to their own wallet. After the last claim the vault is settled with a zero balance.",
  },
];

const ROLE_CARDS = [
  {
    title: "Owners",
    body: "Create vaults, edit beneficiaries while active, deposit, check in, cancel before activation and withdraw cancelled funds.",
  },
  {
    title: "Beneficiaries",
    body: "Review their allocation on a dedicated inheritance page and sign their own claim once the contract permits it.",
  },
  {
    title: "Guardians",
    body: "Inspect the vault and record on-chain approvals that count toward the activation threshold.",
  },
  {
    title: "Verifiers and keepers",
    body: "Verify public vault state without a wallet, or trigger permissionless activation once conditions are met.",
  },
];

const FAQ_PREVIEW = [
  {
    q: "Who holds my assets?",
    a: "The HeirVault Soroban contract holds deposited assets. HeirVault never takes custody and never requests your seed phrase or secret key.",
  },
  {
    q: "What if I miss a check-in?",
    a: "A grace period starts. Check in during the grace period to restore the vault; otherwise it can be activated once any guardian condition is also met.",
  },
  {
    q: "Is everything shown on-chain?",
    a: "Vault balances, allocations and activation state are read from the contract. The interface labels local drafts and development fixtures explicitly.",
  },
];

export default function HomePage() {
  return (
    <div className="hv-container space-y-16 py-12 sm:py-16">
      <section className="grid grid-cols-1 gap-10 lg:grid-cols-[1.2fr_1fr] lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <NetworkBadge />
            <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs font-medium text-muted">
              Built on Soroban
            </span>
          </div>
          <h1 className="mt-5 text-4xl font-semibold leading-tight text-content-strong sm:text-5xl">
            Programmable inheritance for your digital assets.
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-content">
            HeirVault is an on-chain will. Lock supported assets, name your beneficiaries with exact shares,
            and release them automatically when the conditions you set are satisfied — without a custodian in
            the middle.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/vault/new"
              className="inline-flex h-11 items-center rounded-lg bg-brand-600 px-5 text-sm font-medium text-white transition hover:bg-brand-700"
            >
              Create an inheritance vault
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex h-11 items-center rounded-lg border border-border bg-surface px-5 text-sm font-medium text-content-strong transition hover:border-brand-300 hover:text-brand-700"
            >
              View your dashboard
            </Link>
          </div>
          <p className="mt-4 text-xs text-muted">
            Read-only verification is public. Creating and managing vaults requires a Stellar wallet.
          </p>
        </div>

        <Card>
          <CardBody className="space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">How it works</h2>
            <ol className="space-y-4">
              {STEPS.map((item) => (
                <li key={item.step} className="flex gap-4">
                  <span
                    aria-hidden
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-xs font-semibold text-brand-700"
                  >
                    {item.step}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-content-strong">{item.title}</p>
                    <p className="mt-0.5 text-sm text-muted">{item.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </CardBody>
        </Card>
      </section>

      <section aria-labelledby="lifecycle-heading" className="space-y-6">
        <div>
          <h2 id="lifecycle-heading" className="text-2xl font-semibold text-content-strong">
            A lifecycle enforced on-chain
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            The contract is the final authority for every transition. The interface mirrors those states and
            waits for ledger confirmation before claiming success.
          </p>
        </div>
        <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {LIFECYCLE.map((stage, index) => (
            <li key={stage.title}>
              <Card className="h-full">
                <CardBody>
                  <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
                    Phase {index + 1}
                  </p>
                  <h3 className="mt-1 text-base font-semibold text-content-strong">{stage.title}</h3>
                  <p className="mt-2 text-sm text-muted">{stage.body}</p>
                </CardBody>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="features-heading" className="space-y-6">
        <div>
          <h2 id="features-heading" className="text-2xl font-semibold text-content-strong">
            Designed for real inheritance, not a demo
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Every feature maps to a contract entrypoint. Where the contract is not yet deployed, the interface
            says so instead of pretending.
          </p>
        </div>
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <li key={feature.title}>
              <Card className="h-full">
                <CardBody>
                  <h3 className="text-sm font-semibold text-content-strong">{feature.title}</h3>
                  <p className="mt-2 text-sm text-muted">{feature.body}</p>
                </CardBody>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="roles-heading" className="space-y-6">
        <div>
          <h2 id="roles-heading" className="text-2xl font-semibold text-content-strong">
            Built for every participant
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Each role gets a focused journey backed by wallet-scoped reads and contract-authorized actions.
          </p>
        </div>
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {ROLE_CARDS.map((role) => (
            <li key={role.title}>
              <Card className="h-full">
                <CardBody>
                  <h3 className="text-sm font-semibold text-content-strong">{role.title}</h3>
                  <p className="mt-2 text-sm text-muted">{role.body}</p>
                </CardBody>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="trust-heading" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-surface p-6 shadow-card">
          <h2 id="trust-heading" className="text-2xl font-semibold text-content-strong">
            Security and transparency
          </h2>
          <ul className="mt-4 space-y-3 text-sm text-content">
            <li>Wallets sign every write; private keys and seed phrases never enter the page.</li>
            <li>The wallet network is checked against the app network before any signature is requested.</li>
            <li>Transaction success is shown only after Soroban RPC confirms the hash and ledger.</li>
            <li>Public verification reads vault state and explorer links without a wallet connection.</li>
          </ul>
          <div className="mt-5 flex flex-wrap gap-4 text-sm">
            <Link href="/security" className="hv-link">Read the security model</Link>
            <Link href="/how-it-works" className="hv-link">See the full lifecycle</Link>
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-6 shadow-card">
          <h2 className="text-2xl font-semibold text-content-strong">Common questions</h2>
          <div className="mt-4 space-y-3">
            {FAQ_PREVIEW.map((item) => (
              <details key={item.q} className="rounded-xl border border-border p-3">
                <summary className="cursor-pointer text-sm font-medium text-content-strong">{item.q}</summary>
                <p className="mt-2 text-sm text-muted">{item.a}</p>
              </details>
            ))}
          </div>
          <Link href="/faq" className="hv-link mt-4 inline-block text-sm">
            Read all FAQs
          </Link>
        </div>
      </section>

      <section aria-labelledby="environment-heading" className="space-y-4">
        <h2 id="environment-heading" className="text-2xl font-semibold text-content-strong">
          Environment status
        </h2>
        <StatusBanners className="space-y-3" />
      </section>
    </div>
  );
}
