"use client";

import { useMemo, useState } from "react";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { InputField } from "@/components/ui/Field";
import { TxStatus } from "@/components/ui/TxStatus";
import { useVault } from "@/hooks/useVault";
import { useWallet } from "@/hooks/useWallet";
import { formatAssetAmount } from "@/lib/format";
import { IDLE_TRANSACTION, type TransactionState } from "@/lib/stellar/transactions";
import { validateAmount } from "@/lib/vault/validation";
import type { Vault } from "@/lib/vault/types";

/**
 * Owner withdrawal for a cancelled vault.
 *
 * `cancel` only closes the inheritance plan; the assets stay in the contract
 * until the owner calls `withdraw`. Partial and full withdrawals are supported
 * by the contract, and only an owner-authorized signature can move funds.
 */
export function WithdrawPanel({ vault }: { vault: Vault }) {
  const { address, networkMatches } = useWallet();
  const { withdraw, contractConfigured } = useVault();
  const [amount, setAmount] = useState("");
  const [touched, setTouched] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tx, setTx] = useState<TransactionState>(IDLE_TRANSACTION);

  const balance = vault.asset.amount;
  const hasBalance = Number(balance) > 0;
  const isOwner = !!address && address === vault.owner;
  const cancelled = vault.status === "cancelled";
  const validation = useMemo(
    () => validateAmount(amount, vault.asset.decimals, { field: "withdrawAmount", available: balance }),
    [amount, balance, vault.asset.decimals],
  );
  const error = touched && !validation.valid ? validation.issues[0]?.message : undefined;

  async function runWithdraw() {
    if (busy) return;
    setConfirming(false);
    setBusy(true);
    try {
      const result = await withdraw(vault.id, amount.trim());
      setTx(result);
      if (result.phase === "success") {
        setAmount("");
        setTouched(false);
      }
    } finally {
      setBusy(false);
    }
  }

  if (!cancelled) return null;

  const disabled =
    !contractConfigured || !isOwner || !networkMatches || !hasBalance || !validation.valid || busy;

  return (
    <Card>
      <CardHeader
        title="Withdraw funds"
        description="This vault is cancelled. Withdraw the remaining assets back to the owner wallet."
      />
      <CardBody className="space-y-4">
        <p className="text-sm text-muted">
          Balance held by the vault:{" "}
          <span className="font-semibold text-content-strong">
            {formatAssetAmount(balance, vault.asset.symbol, vault.asset.decimals)}
          </span>
        </p>

        {!hasBalance && (
          <Alert tone="info" title="Nothing left to withdraw">
            The full balance has been withdrawn from the contract.
          </Alert>
        )}

        {!isOwner && hasBalance && (
          <Alert tone="neutral">Only the vault owner can withdraw cancelled-vault funds.</Alert>
        )}

        {isOwner && hasBalance && (
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              setTouched(true);
              if (!validation.valid) return;
              setConfirming(true);
            }}
          >
            <InputField
              label="Withdraw amount"
              type="text"
              inputMode="decimal"
              placeholder="0.00"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              onBlur={() => setTouched(true)}
              error={error}
              trailing={<span className="hv-hint">{vault.asset.symbol}</span>}
              required
            />
            <div className="flex flex-wrap gap-2">
              <Button
                type="submit"
                disabled={disabled}
                loading={busy}
                loadingLabel="Submitting withdrawal…"
              >
                Withdraw {vault.asset.symbol}
              </Button>
              <Button type="button" variant="outline" onClick={() => setAmount(balance)}>
                Use full balance
              </Button>
            </div>
          </form>
        )}

        <TxStatus state={tx} />
      </CardBody>

      <ConfirmDialog
        open={confirming}
        title="Withdraw funds?"
        description="The contract transfers the requested amount from the cancelled vault to your wallet."
        confirmLabel="Sign withdrawal"
        loading={busy}
        onCancel={() => setConfirming(false)}
        onConfirm={runWithdraw}
        body={
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Amount</dt>
              <dd className="font-medium text-content-strong">{amount.trim()} {vault.asset.symbol}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Destination</dt>
              <dd className="font-mono text-xs text-content-strong">{vault.owner}</dd>
            </div>
          </dl>
        }
      />
    </Card>
  );
}
