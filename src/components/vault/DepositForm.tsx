"use client";

import { useEffect, useMemo, useState } from "react";

import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { InputField } from "@/components/ui/Field";
import { TxStatus } from "@/components/ui/TxStatus";
import { useWallet } from "@/hooks/useWallet";
import { useVault } from "@/hooks/useVault";
import { createSdkClient } from "@/lib/sdk/heirvault";
import { formatAssetAmount } from "@/lib/format";
import { IDLE_TRANSACTION, type TransactionState } from "@/lib/stellar/transactions";
import { fromBaseUnits } from "@/lib/vault/calculations";
import { validateAmount } from "@/lib/vault/validation";
import type { Vault } from "@/lib/vault/types";

function isVaultOpenForDeposits(vault: Vault): boolean {
  return vault.status !== "cancelled" && vault.status !== "completed";
}

export interface DepositFormProps {
  vault: Vault;
  /**
   * Available balance for the asset, when known. `undefined` means the balance
   * could not be read — we then skip the insufficient-funds check rather than
   * guessing.
   */
  available?: string;
}

export function DepositForm({ vault, available }: DepositFormProps) {
  const { address, networkMatches } = useWallet();
  const { deposit, contractConfigured } = useVault();
  const [amount, setAmount] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [balanceResult, setBalanceResult] = useState<{
    key: string;
    balance: string | null;
  } | null>(null);
  const [tx, setTx] = useState<TransactionState>(IDLE_TRANSACTION);

  const balanceRequestKey =
    address &&
    address === vault.owner &&
    contractConfigured &&
    isVaultOpenForDeposits(vault)
      ? `${address}:${vault.id}:${vault.asset.contractId ?? ""}:${vault.asset.decimals}:${tx.phase}`
      : null;

  useEffect(() => {
    if (!balanceRequestKey || !address) return;
    let cancelled = false;
    createSdkClient({ address })
      .getAssetBalance(address, {
        assetContractId: vault.asset.contractId || undefined,
      })
      .then((raw) => {
        if (!cancelled) {
          setBalanceResult({
            key: balanceRequestKey,
            balance: fromBaseUnits(raw, vault.asset.decimals),
          });
        }
      })
      .catch(() => {
        if (!cancelled) setBalanceResult({ key: balanceRequestKey, balance: null });
      });
    return () => {
      cancelled = true;
    };
  }, [address, balanceRequestKey, vault.asset.contractId, vault.asset.decimals]);

  const walletBalance =
    balanceRequestKey && balanceResult?.key === balanceRequestKey ? balanceResult.balance : null;

  const validation = useMemo(
    () => validateAmount(amount, vault.asset.decimals, { field: "amount", available }),
    [amount, available, vault.asset.decimals],
  );
  const error = touched && !validation.valid ? validation.issues[0]?.message : undefined;

  const isOwner = !!address && address === vault.owner;
  const terminal = vault.status === "cancelled" || vault.status === "completed";

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setTouched(true);
    if (!validation.valid) return;
    setBusy(true);
    try {
      const result = await deposit(vault.id, amount.trim());
      setTx(result);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader
        title="Deposit / top up"
        description={`Add ${vault.asset.symbol} to this vault from your connected wallet.`}
      />
      <form onSubmit={submit}>
        <CardBody className="space-y-4">
          <InputField
            label="Amount"
            type="text"
            inputMode="decimal"
            placeholder="0.00"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            onBlur={() => setTouched(true)}
            error={error}
            required
            trailing={<span className="hv-hint">{vault.asset.symbol}</span>}
          />

          <div className="space-y-1 text-xs text-muted">
            <p>
              Current protected balance:{" "}
              {formatAssetAmount(vault.asset.amount, vault.asset.symbol, vault.asset.decimals)}
            </p>
            {walletBalance !== null && (
              <p>
                Connected wallet balance:{" "}
                {formatAssetAmount(walletBalance, vault.asset.symbol, vault.asset.decimals)} (network fees and
                account reserve still apply)
              </p>
            )}
          </div>

          {!isOwner && <Alert tone="neutral">Only the vault owner can deposit.</Alert>}
          {isOwner && !networkMatches && (
            <Alert tone="danger">Switch your wallet to the app network before depositing.</Alert>
          )}
          {terminal && <Alert tone="neutral">This vault is {vault.status}; deposits are closed.</Alert>}

          <Button
            type="submit"
            fullWidth
            loading={busy}
            loadingLabel="Submitting deposit…"
            disabled={!isOwner || terminal || busy || (touched && !validation.valid)}
          >
            Deposit {vault.asset.symbol}
          </Button>

          <TxStatus state={tx} />
        </CardBody>
      </form>
    </Card>
  );
}
