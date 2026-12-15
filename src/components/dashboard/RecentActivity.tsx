"use client";

import Link from "next/link";

import { Badge } from "@/components/ui/Badge";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Table, type Column } from "@/components/ui/Table";
import { formatDateTime, truncateMiddle } from "@/lib/format";
import { getTransactionUrl, isExplorableHash } from "@/lib/stellar/explorer";
import type { Vault, VaultTransaction, VaultTransactionType } from "@/lib/vault/types";

const TYPE_LABELS: Record<VaultTransactionType, string> = {
  deploy: "Deploy",
  deposit: "Deposit",
  "check-in": "Check-in",
  "beneficiary-update": "Beneficiaries updated",
  "guardian-update": "Guardians updated",
  "guardian-approval": "Guardian approval",
  activation: "Activation",
  claim: "Claim",
  cancel: "Cancellation",
  withdraw: "Withdrawal",
};

interface ActivityRow extends VaultTransaction {
  vaultId: string;
  vaultName: string;
}

/** Confirmed transactions recorded for this wallet's vaults, newest first. */
export function RecentActivity({ vaults }: { vaults: Vault[] }) {
  const rows: ActivityRow[] = vaults
    .flatMap((vault) =>
      vault.transactions.map((transaction) => ({
        ...transaction,
        vaultId: vault.id,
        vaultName: vault.name,
      })),
    )
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 8);

  const columns: Column<ActivityRow>[] = [
    {
      key: "vault",
      header: "Vault",
      render: (row) => (
        <Link href={`/vault/${row.vaultId}`} className="hv-link text-sm">
          {row.vaultName}
        </Link>
      ),
    },
    { key: "event", header: "Event", render: (row) => TYPE_LABELS[row.type] },
    { key: "when", header: "When", render: (row) => formatDateTime(row.timestamp) },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <Badge tone={row.status === "success" ? "success" : row.status === "pending" ? "warning" : "danger"}>
          {row.status}
        </Badge>
      ),
    },
    {
      key: "hash",
      header: "Transaction",
      align: "right",
      render: (row) => {
        const url = getTransactionUrl(row.hash);
        if (url) {
          return (
            <a href={url} target="_blank" rel="noreferrer" className="hv-link font-mono text-xs">
              {truncateMiddle(row.hash, 6)}
            </a>
          );
        }
        return (
          <span className="font-mono text-xs text-muted">
            {isExplorableHash(row.hash) ? truncateMiddle(row.hash, 6) : "dev fixture"}
          </span>
        );
      },
    },
  ];

  return (
    <Card>
      <CardHeader
        title="Recent activity"
        description="On-chain transactions this app submitted and confirmed, newest first."
      />
      <CardBody>
        <Table
          columns={columns}
          rows={rows}
          rowKey={(row) => `${row.vaultId}-${row.hash}`}
          caption="Recent vault activity"
          emptyMessage="No confirmed transactions have been recorded yet."
        />
      </CardBody>
    </Card>
  );
}
