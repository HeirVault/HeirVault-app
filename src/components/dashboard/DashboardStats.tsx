"use client";

import { useMemo } from "react";

import { Stat } from "@/components/ui/Stat";
import { deriveClaimStatus, deriveVaultState } from "@/lib/vault/calculations";
import { formatNumber } from "@/lib/format";
import type { Vault } from "@/lib/vault/types";

export interface DashboardStatsProps {
  vaults: Vault[];
}

export function DashboardStats({ vaults }: DashboardStatsProps) {
  const summary = useMemo(() => {
    const now = new Date();
    const balances = new Map<string, { amount: number; decimals: number }>();
    let beneficiaries = 0;
    let active = 0;
    let triggered = 0;
    let completed = 0;
    let needsCheckIn = 0;
    let pendingGuardianApprovals = 0;
    let claimableClaims = 0;

    for (const vault of vaults) {
      const state = deriveVaultState(vault, now);
      if (state.status !== "cancelled" && state.status !== "draft") {
        const amount = Number(vault.asset.amount);
        if (Number.isFinite(amount) && amount > 0) {
          const existing = balances.get(vault.asset.symbol);
          balances.set(vault.asset.symbol, {
            amount: (existing?.amount ?? 0) + amount,
            decimals: Math.max(existing?.decimals ?? 0, vault.asset.decimals),
          });
        }
      }
      beneficiaries += vault.beneficiaries.length;
      if (state.status === "active" || state.status === "grace") active += 1;
      if (state.status === "triggered") triggered += 1;
      if (state.status === "completed") completed += 1;
      if (state.checkInOverdue && state.status !== "triggered" && state.status !== "cancelled") {
        needsCheckIn += 1;
      }
      if (
        (state.status === "active" || state.status === "grace") &&
        vault.activation.trigger !== "missed-check-in"
      ) {
        pendingGuardianApprovals += state.guardianApprovalsRemaining;
      }
      if (state.status === "triggered") {
        for (const beneficiary of vault.beneficiaries) {
          if (deriveClaimStatus(vault, beneficiary.address, now) === "available") {
            claimableClaims += 1;
          }
        }
      }
    }

    const protectedLabel =
      balances.size === 0
        ? "0"
        : Array.from(balances.entries())
            .map(([symbol, value]) => `${formatNumber(value.amount, value.decimals)} ${symbol}`)
            .join(" · ");

    return {
      protectedLabel,
      beneficiaries,
      active,
      triggered,
      completed,
      needsCheckIn,
      pendingGuardianApprovals,
      claimableClaims,
    };
  }, [vaults]);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Stat
        label="Protected assets"
        value={summary.protectedLabel}
        hint="Sum of balances held by your non-cancelled vaults"
      />
      <Stat
        label="Active vaults"
        value={summary.active}
        hint={`${summary.triggered} triggered · ${summary.completed} completed`}
      />
      <Stat
        label="Beneficiaries"
        value={summary.beneficiaries}
        hint="Across all vaults"
      />
      <Stat
        label="Needs check-in"
        value={summary.needsCheckIn}
        hint={summary.needsCheckIn > 0 ? "Overdue — grace period running" : "All up to date"}
      />
      <Stat
        label="Guardian approvals pending"
        value={summary.pendingGuardianApprovals}
        hint="Approvals still needed across guardian-gated vaults"
      />
      <Stat
        label="Claims available"
        value={summary.claimableClaims}
        hint="Beneficiary allocations ready to claim"
      />
    </div>
  );
}
