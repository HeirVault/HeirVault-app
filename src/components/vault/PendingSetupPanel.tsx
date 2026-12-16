"use client";

import { useMemo, useState } from "react";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { TxStatus } from "@/components/ui/TxStatus";
import { useWallet } from "@/hooks/useWallet";
import { useVault } from "@/hooks/useVault";
import { IDLE_TRANSACTION, type TransactionState } from "@/lib/stellar/transactions";
import { remainingSetupSteps, snapshotFromVault, type PendingSetupStep } from "@/lib/vault/deployment";
import { formatAllocation } from "@/lib/vault/calculations";
import type { Vault } from "@/lib/vault/types";

function describeStep(step: PendingSetupStep): string {
  switch (step.kind) {
    case "add-beneficiary":
      return `Add beneficiary ${step.address} (${formatAllocation(step.allocationBps)})`;
    case "update-beneficiary":
      return `Update beneficiary ${step.address} to ${formatAllocation(step.allocationBps)}`;
    case "add-guardian":
      return `Add guardian ${step.address}`;
    case "set-guardian-threshold":
      return `Set guardian threshold to ${step.threshold}`;
    case "deposit":
      return `Deposit remaining ${step.amount}`;
  }
}

/**
 * Shown when a vault exists on-chain but its multi-transaction setup was
 * interrupted. Resuming re-reads chain state and only submits missing steps.
 */
export function PendingSetupPanel({ vault }: { vault: Vault }) {
  const { address, networkMatches } = useWallet();
  const { contractConfigured, deployVault } = useVault();
  const [busy, setBusy] = useState(false);
  const [tx, setTx] = useState<TransactionState>(IDLE_TRANSACTION);

  const pending = vault.pendingSetup;
  const remaining = useMemo(
    () => (pending ? remainingSetupSteps(pending, snapshotFromVault(vault)) : []),
    [pending, vault],
  );

  if (!pending) {
    if (tx.phase === "success") {
      return (
        <Alert tone="success" title="Vault setup completed">
          The remaining setup transactions were confirmed on-chain and your vault is fully configured.
        </Alert>
      );
    }
    return null;
  }

  const isOwner = !!address && address === vault.owner;
  const blockedReason = !contractConfigured
    ? "No HeirVault contract is configured for this environment."
    : !address
      ? "Connect the owner wallet to resume setup."
      : !isOwner
        ? "Only the vault owner can resume setup."
        : !networkMatches
          ? "Switch your wallet to the app network to resume setup."
          : undefined;

  async function resume() {
    if (busy) return;
    setBusy(true);
    try {
      setTx(await deployVault(vault.id));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Alert tone="warning" title={`Vault ${vault.id} setup is incomplete`}>
      <p>
        The vault was created on-chain, but {remaining.length} setup transaction
        {remaining.length === 1 ? "" : "s"} still need confirmation. Resuming re-reads the confirmed
        on-chain state, skips completed steps, and submits only what remains.
      </p>
      {remaining.length > 0 && (
        <ul className="mt-2 list-inside list-disc space-y-1 break-all text-xs">
          {remaining.map((step) => (
            <li key={`${step.kind}:${"address" in step ? step.address : step.kind}`}>
              {describeStep(step)}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={resume} loading={busy} loadingLabel="Resuming setup…" disabled={!!blockedReason || busy}>
          Resume vault setup
        </Button>
        {blockedReason && <p className="text-xs">{blockedReason}</p>}
      </div>
      <TxStatus state={tx} className="mt-3" />
    </Alert>
  );
}
