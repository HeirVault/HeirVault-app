import Link from "next/link";

import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";

export const metadata = { title: "How it works — HeirVault" };

const PHASES = [
  {
    title: "1. Create and configure",
    body: "The owner connects a Stellar wallet, names beneficiaries with basis-point shares totalling exactly 100%, optionally adds guardians, and chooses an activation mode. Each beneficiary, guardian and threshold change is a separate owner-authorized contract call, so progress is explicit and resumable.",
  },
  {
    title: "2. Fund the vault",
    body: "The vault starts empty and unfunded. Deposits transfer a supported SEP-41 asset into the HeirVault contract, which tracks each vault's balance independently. Only the owner can cancel or withdraw, and only before activation.",
  },
  {
    title: "3. Prove liveness",
    body: "For check-in-gated vaults, the owner checks in before the deadline. The deadline is last check-in + check-in period. Missing it starts the grace period; checking in during the grace period restores the vault to active and resets guardian votes for the current attempt.",
  },
  {
    title: "4. Activation and claims",
    body: "Once the contract confirms the activation conditions are met, anyone may submit the permissionless activate_vault call. The contract snapshots the balance, and each beneficiary claims their exact allocation directly to their wallet. The vault becomes Completed when all allocations are claimed.",
  },
];

const ROLES = [
  {
    role: "Owner",
    body: "Creates the vault, configures heirs and guardians, deposits and tops up, checks in, cancels before activation, and withdraws funds from a cancelled vault.",
  },
  {
    role: "Beneficiary",
    body: "Reads their allocation and claims it after the vault activates. Claiming is authorized by the beneficiary's own wallet; no one else can claim on their behalf.",
  },
  {
    role: "Guardian",
    body: "Reviews the vault and records an approval on-chain for guardian-gated activation modes. Approvals count toward the configured threshold and are cleared by an owner check-in.",
  },
  {
    role: "Keeper / verifier",
    body: "Any Stellar account can trigger activation once the on-chain conditions are satisfied. Anyone can inspect public vault state and transaction history without connecting a wallet.",
  },
];

export default function HowItWorksPage() {
  return (
    <div className="hv-container space-y-10 py-12">
      <PageHeader
        eyebrow="How it works"
        title="From deposit to inheritance in four contract phases"
        description="HeirVault is a non-custodial set of Soroban contract entrypoints. The interface never moves funds itself; it prepares, simulates, asks your wallet to sign, submits and waits for ledger confirmation."
      />
      <ol className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {PHASES.map((phase) => (
          <li key={phase.title}>
            <Card className="h-full">
              <CardHeader title={phase.title} />
              <CardBody>
                <p className="text-sm text-content">{phase.body}</p>
              </CardBody>
            </Card>
          </li>
        ))}
      </ol>

      <section aria-labelledby="roles-heading" className="space-y-4">
        <h2 id="roles-heading" className="text-2xl font-semibold text-content-strong">
          Who can do what
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {ROLES.map((item) => (
            <Card key={item.role}>
              <CardHeader title={item.role} />
              <CardBody>
                <p className="text-sm text-content">{item.body}</p>
              </CardBody>
            </Card>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-surface p-6">
        <h2 className="text-xl font-semibold text-content-strong">Ready to try it?</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Creating and managing a vault requires a Stellar wallet on the configured network. Public verification
          never requires a wallet.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            href="/vault/new"
            className="inline-flex h-10 items-center rounded-lg bg-brand-600 px-4 text-sm font-medium text-white transition hover:bg-brand-700"
          >
            Create a vault
          </Link>
          <Link href="/verify" className="hv-link self-center text-sm">
            Verify an existing vault
          </Link>
        </div>
      </section>
    </div>
  );
}
