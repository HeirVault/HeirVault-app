"use client";

import { useMemo, useState } from "react";

import { Alert } from "@/components/ui/Alert";
import { AddressDisplay } from "@/components/ui/AddressDisplay";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { InputField } from "@/components/ui/Field";
import { TxStatus } from "@/components/ui/TxStatus";
import { useVault } from "@/hooks/useVault";
import { useWallet } from "@/hooks/useWallet";
import { bpsToPercent, totalAllocationBps } from "@/lib/vault/calculations";
import { IDLE_TRANSACTION, type TransactionState } from "@/lib/stellar/transactions";
import { isValidStellarAddress } from "@/lib/vault/validation";
import { TOTAL_ALLOCATION_BPS, type Vault } from "@/lib/vault/types";

type PendingAction =
  | { kind: "remove"; address: string }
  | { kind: "update"; address: string; allocationBps: number }
  | { kind: "add"; address: string; label: string; allocationBps: number }
  | null;

function percentToBps(value: string): number {
  const percent = Number(value);
  if (!Number.isFinite(percent)) return 0;
  return Math.round(percent * 100);
}

/**
 * On-chain beneficiary editing for an existing vault.
 *
 * Each change is an individual contract call submitted through the SDK. The
 * contract enforces editability, ownership, the 10_000 bps ceiling and the
 * activation-time 100% total; this form only prevents obviously invalid input.
 */
export function BeneficiaryManager({ vault }: { vault: Vault }) {
  const { address, networkMatches } = useWallet();
  const {
    contractConfigured,
    addBeneficiary,
    updateBeneficiary,
    removeBeneficiary,
  } = useVault();

  const [shares, setShares] = useState<Record<string, string>>({});
  const [newAddress, setNewAddress] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [newShare, setNewShare] = useState("");
  const [touched, setTouched] = useState(false);
  const [pending, setPending] = useState<PendingAction>(null);
  const [tx, setTx] = useState<TransactionState>(IDLE_TRANSACTION);

  const totalBps = useMemo(() => totalAllocationBps(vault.beneficiaries), [vault.beneficiaries]);
  const remainingBps = TOTAL_ALLOCATION_BPS - totalBps;
  const isOwner = !!address && address === vault.owner;
  const onChain = /^\d+$/.test(vault.id);
  const editable =
    isOwner &&
    onChain &&
    contractConfigured &&
    networkMatches &&
    (vault.status === "active" || vault.status === "grace");

  const newBps = percentToBps(newShare);
  const newAddressError =
    touched && newAddress.trim() && !isValidStellarAddress(newAddress.trim())
      ? "Enter a valid Stellar account address (G…)."
      : undefined;
  const newShareError =
    touched && newShare.trim() && (newBps <= 0 || newBps > TOTAL_ALLOCATION_BPS)
      ? "Enter a share between 0.01% and 100%."
      : touched && newBps > remainingBps
        ? `Only ${bpsToPercent(remainingBps)}% is unallocated. Reduce an existing share first.`
        : undefined;
  const addValid =
    isValidStellarAddress(newAddress.trim()) &&
    newBps > 0 &&
    newBps <= remainingBps &&
    !vault.beneficiaries.some(
      (beneficiary) => beneficiary.address.toUpperCase() === newAddress.trim().toUpperCase(),
    );

  async function run() {
    if (!pending) return;
    const action = pending;
    setPending(null);
    const result =
      action.kind === "remove"
        ? await removeBeneficiary(vault.id, action.address)
        : action.kind === "update"
          ? await updateBeneficiary(vault.id, action.address, action.allocationBps)
          : await addBeneficiary(vault.id, action.address, action.allocationBps, action.label);
    setTx(result);
    if (result.phase === "success" && action.kind === "add") {
      setNewAddress("");
      setNewLabel("");
      setNewShare("");
      setTouched(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="text-muted">
          Total allocated:{" "}
          <span className="font-semibold text-content-strong">{bpsToPercent(totalBps)}%</span>
        </p>
        <p className="text-muted">
          Unallocated:{" "}
          <span className="font-semibold text-content-strong">{bpsToPercent(Math.max(0, remainingBps))}%</span>
        </p>
      </div>

      {totalBps !== TOTAL_ALLOCATION_BPS && (
        <Alert tone="warning" title="Allocations must total exactly 100% to activate">
          Add the remaining {bpsToPercent(Math.max(0, remainingBps))}% before the vault can release to heirs.
        </Alert>
      )}

      {!onChain && (
        <Alert tone="warning">
          This vault is a local draft and has no on-chain beneficiary slots yet. Deploy it from the wizard
          with the desired distribution.
        </Alert>
      )}

      {onChain && isOwner && !contractConfigured && (
        <Alert tone="neutral">
          No HeirVault contract is configured in this environment, so beneficiary edits are unavailable.
        </Alert>
      )}

      {onChain && isOwner && contractConfigured && !networkMatches && (
        <Alert tone="danger">
          Switch your wallet to the app&rsquo;s configured network before editing beneficiaries.
        </Alert>
      )}

      {!editable &&
        onChain &&
        isOwner &&
        contractConfigured &&
        networkMatches && (
          <Alert tone="neutral">
            Beneficiary edits are only available to the vault owner while the vault is active or in its grace
            period.
          </Alert>
        )}

      <ul className="space-y-3">
        {vault.beneficiaries.map((beneficiary) => {
          const value = shares[beneficiary.address] ?? String(beneficiary.allocationBps / 100);
          const bps = percentToBps(value);
          const otherTotal = totalBps - beneficiary.allocationBps;
          const valid = bps > 0 && bps + otherTotal <= TOTAL_ALLOCATION_BPS;
          return (
            <li
              key={beneficiary.id}
              className="rounded-xl border border-border bg-surface p-4"
            >
              <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                <div className="min-w-0 space-y-1">
                  {beneficiary.label && (
                    <p className="text-sm font-medium text-content-strong">{beneficiary.label}</p>
                  )}
                  <AddressDisplay address={beneficiary.address} />
                  <p className="text-xs text-muted">
                    Current share: {bpsToPercent(beneficiary.allocationBps)}%
                  </p>
                </div>
                <div className="flex flex-wrap items-end gap-2">
                  <InputField
                    label="New share (%)"
                    type="number"
                    min={0.01}
                    max={100}
                    step={0.01}
                    value={value}
                    disabled={!editable}
                    onChange={(event) =>
                      setShares((current) => ({
                        ...current,
                        [beneficiary.address]: event.target.value,
                      }))
                    }
                    error={
                      editable && !valid
                        ? `Other heirs hold ${bpsToPercent(otherTotal)}%, so this share can be at most ${bpsToPercent(TOTAL_ALLOCATION_BPS - otherTotal)}%.`
                        : undefined
                    }
                    containerClassName="w-36"
                  />
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={!editable || !valid || bps === beneficiary.allocationBps}
                    onClick={() =>
                      setPending({ kind: "update", address: beneficiary.address, allocationBps: bps })
                    }
                  >
                    Update share
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={!editable}
                    onClick={() => setPending({ kind: "remove", address: beneficiary.address })}
                  >
                    Remove
                  </Button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <form
        className="space-y-3 rounded-xl border border-dashed border-border p-4"
        onSubmit={(event) => {
          event.preventDefault();
          setTouched(true);
          if (!addValid) return;
          setPending({
            kind: "add",
            address: newAddress.trim(),
            label: newLabel.trim(),
            allocationBps: newBps,
          });
        }}
      >
        <h3 className="text-sm font-semibold text-content-strong">Add beneficiary</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <InputField
            label="Stellar address"
            placeholder="G…"
            value={newAddress}
            disabled={!editable}
            onChange={(event) => setNewAddress(event.target.value)}
            error={newAddressError}
            required
          />
          <InputField
            label="Label"
            placeholder="Optional"
            value={newLabel}
            disabled={!editable}
            onChange={(event) => setNewLabel(event.target.value)}
            hint="Stored locally only."
          />
          <InputField
            label="Share (%)"
            type="number"
            min={0.01}
            max={100}
            step={0.01}
            value={newShare}
            disabled={!editable}
            onChange={(event) => setNewShare(event.target.value)}
            error={newShareError}
            hint={`${bpsToPercent(Math.max(0, remainingBps))}% unallocated`}
            required
          />
        </div>
        <Button type="submit" disabled={!editable}>
          Add beneficiary
        </Button>
      </form>

      <TxStatus state={tx} />

      <ConfirmDialog
        open={pending?.kind === "remove"}
        title="Remove this beneficiary?"
        description="The contract marks the slot inactive and releases its allocation. Previously accrued claims remain auditable on-chain."
        confirmLabel="Remove beneficiary"
        destructive
        onCancel={() => setPending(null)}
        onConfirm={run}
      />
      <ConfirmDialog
        open={pending?.kind === "update"}
        title="Update beneficiary share?"
        description="This submits a signed contract call changing the on-chain allocation."
        confirmLabel="Update share"
        onCancel={() => setPending(null)}
        onConfirm={run}
        body={
          pending?.kind === "update" ? (
            <p className="font-mono text-xs break-all">
              {pending.address} → {bpsToPercent(pending.allocationBps)}%
            </p>
          ) : null
        }
      />
      <ConfirmDialog
        open={pending?.kind === "add"}
        title="Add this beneficiary?"
        description="This submits a signed contract call adding the beneficiary and allocation on-chain."
        confirmLabel="Add beneficiary"
        onCancel={() => setPending(null)}
        onConfirm={run}
        body={
          pending?.kind === "add" ? (
            <p className="font-mono text-xs break-all">
              {pending.address} → {bpsToPercent(pending.allocationBps)}%
            </p>
          ) : null
        }
      />
    </div>
  );
}
