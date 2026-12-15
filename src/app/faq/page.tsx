import Link from "next/link";

import { PageHeader } from "@/components/ui/PageHeader";

export const metadata = { title: "FAQ — HeirVault" };

const FAQS = [
  {
    q: "Does HeirVault hold my keys or assets?",
    a: "No. Assets are held by the Soroban HeirVault contract, and your wallet signs transactions locally. HeirVault never receives your secret key or seed phrase.",
  },
  {
    q: "Which wallets are supported?",
    a: "The app ships with a Freighter adapter. Other Stellar wallets can be added through the wallet adapter interface without changing the rest of the application.",
  },
  {
    q: "When can beneficiaries claim?",
    a: "After activation. Depending on the vault's activation mode, activation requires the grace period after a missed check-in, a guardian approval threshold, or both. Once conditions are met, anyone may call activate_vault and each beneficiary claims their own share.",
  },
  {
    q: "What happens if I miss a check-in?",
    a: "A grace period begins. If you check in before it ends, the vault returns to active. If the grace period lapses and any required guardian approvals exist, the vault can be activated by anyone.",
  },
  {
    q: "Can I cancel a vault?",
    a: "Yes, while it is active or in grace. Cancelling stops activation and claims, but it does not automatically transfer funds. The owner withdraws the balance with a separate withdraw transaction.",
  },
  {
    q: "Why do I see development data?",
    a: "Development fixtures appear only when no HeirVault contract is configured and NEXT_PUBLIC_ENABLE_DEV_FIXTURES is enabled. They are clearly labelled and are never represented as on-chain state.",
  },
  {
    q: "Can I change beneficiaries after deploying?",
    a: "Yes, while the vault is active or in grace. Owner-authorized calls can add, remove or update beneficiary shares through the SDK. Allocations must total exactly 100% before activation.",
  },
  {
    q: "Where can I inspect a vault without connecting a wallet?",
    a: "Use the public verification page. Enter the numeric vault id or open a shared /verify/[id] link.",
  },
];

export default function FaqPage() {
  return (
    <div className="hv-container space-y-8 py-12">
      <PageHeader
        eyebrow="FAQ"
        title="Frequently asked questions"
        description="Short answers about custody, activation, claims and the interface's data sources."
      />
      <div className="space-y-3">
        {FAQS.map((item) => (
          <details
            key={item.q}
            className="group rounded-xl border border-border bg-surface p-4 open:shadow-card"
          >
            <summary className="cursor-pointer list-inside list-disc text-sm font-semibold text-content-strong marker:text-brand-500">
              {item.q}
            </summary>
            <p className="mt-3 text-sm text-content">{item.a}</p>
          </details>
        ))}
      </div>
      <p className="text-sm text-muted">
        Still curious? Read <Link href="/how-it-works" className="hv-link">how it works</Link> or{" "}
        <Link href="/docs" className="hv-link">setup documentation</Link>.
      </p>
    </div>
  );
}
