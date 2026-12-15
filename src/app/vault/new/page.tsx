"use client";

import { StatusBanners } from "@/components/layout/StatusBanners";
import { PageHeader } from "@/components/ui/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { VaultWizard } from "@/components/vault/wizard/VaultWizard";

export default function NewVaultPage() {
  return (
    <div className="hv-container space-y-8 py-10">
      <PageHeader
        eyebrow="New vault"
        title="Create an inheritance vault"
        description="Eight short steps: vault details, the asset you deposit, beneficiaries and their shares, optional guardians, activation conditions, a review, and finally the wallet-signed deployment transactions."
      />

      <Alert tone="neutral" title="Your assets stay yours">
        Nothing is submitted until you approve each transaction in your wallet. Deployment creates the vault
        first, then separately configures beneficiaries, guardians and the initial deposit, confirming every
        step on-chain before reporting success.
      </Alert>

      <StatusBanners className="space-y-3" />

      <VaultWizard />
    </div>
  );
}
