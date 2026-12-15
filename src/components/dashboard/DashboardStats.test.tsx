import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FIXTURE_ADDRESSES } from "@/lib/vault/mock-data";
import { addDays } from "@/lib/vault/calculations";
import type { Vault } from "@/lib/vault/types";

import { DashboardStats } from "./DashboardStats";

function baseVault(overrides: Partial<Vault>): Vault {
  const now = new Date();
  return {
    id: "1",
    owner: FIXTURE_ADDRESSES.owner,
    name: "Vault",
    status: "active",
    network: "testnet",
    createdAt: addDays(now, -5).toISOString(),
    lastCheckInAt: now.toISOString(),
    nextCheckInDueAt: addDays(now, 30).toISOString(),
    asset: { contractId: "", symbol: "XLM", decimals: 7, amount: "100" },
    beneficiaries: [
      { id: "b1", address: FIXTURE_ADDRESSES.heir1, allocationBps: 6000 },
      { id: "b2", address: FIXTURE_ADDRESSES.heir2, allocationBps: 4000 },
    ],
    guardians: [],
    activation: {
      trigger: "missed-check-in",
      checkInIntervalDays: 30,
      gracePeriodDays: 7,
      guardianThreshold: 1,
    },
    activationApprovals: [],
    transactions: [],
    ...overrides,
  };
}

describe("DashboardStats", () => {
  it("aggregates protected assets per symbol and reports lifecycle counts", () => {
    const vaults = [
      baseVault({ id: "1" }),
      baseVault({
        id: "2",
        status: "completed",
        asset: { contractId: "", symbol: "XLM", decimals: 7, amount: "25" },
        guardians: [
          { id: "g1", address: FIXTURE_ADDRESSES.guardian1, role: "primary", approvalStatus: "pending" },
        ],
        activation: {
          trigger: "guardian-approval",
          checkInIntervalDays: 30,
          gracePeriodDays: 7,
          guardianThreshold: 1,
        },
      }),
      baseVault({
        id: "3",
        status: "triggered",
        activatedAt: new Date().toISOString(),
        asset: { contractId: "", symbol: "USDC", decimals: 7, amount: "50" },
      }),
      baseVault({
        id: "4",
        status: "cancelled",
        asset: { contractId: "", symbol: "XLM", decimals: 7, amount: "999" },
      }),
    ];

    render(<DashboardStats vaults={vaults} />);
    expect(screen.getByText("125 XLM · 50 USDC")).toBeInTheDocument();
    expect(screen.getByText(/1 triggered · 1 completed/)).toBeInTheDocument();
    // 2 heirs per vault across 4 vaults
    expect(screen.getByText("8")).toBeInTheDocument();
  });
});
