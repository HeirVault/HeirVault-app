import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { FIXTURE_ADDRESSES } from "@/lib/vault/mock-data";
import type { Vault } from "@/lib/vault/types";

const checkInMock = vi.fn();
let walletAddress: string = FIXTURE_ADDRESSES.owner;

vi.mock("@/hooks/useWallet", () => ({
  useWallet: () => ({
    address: walletAddress,
    status: "connected",
    networkMatches: true,
  }),
}));

vi.mock("@/hooks/useVault", () => ({
  useVault: () => ({ checkIn: checkInMock }),
}));

import { CheckInPanel } from "./CheckInPanel";

function activeVault(): Vault {
  const now = new Date();
  return {
    id: "3",
    owner: FIXTURE_ADDRESSES.owner,
    name: "Check-in vault",
    status: "active",
    network: "testnet",
    createdAt: now.toISOString(),
    lastCheckInAt: now.toISOString(),
    nextCheckInDueAt: new Date(now.getTime() + 86_400_000).toISOString(),
    asset: { contractId: "", symbol: "XLM", decimals: 7, amount: "10" },
    beneficiaries: [],
    guardians: [],
    activation: {
      trigger: "missed-check-in",
      checkInIntervalDays: 30,
      gracePeriodDays: 7,
      guardianThreshold: 1,
    },
    activationApprovals: [],
    transactions: [],
  };
}

describe("CheckInPanel", () => {
  beforeEach(() => {
    walletAddress = FIXTURE_ADDRESSES.owner;
    checkInMock.mockReset();
    checkInMock.mockResolvedValue({ phase: "success", hash: "tx", ledger: 1 });
  });

  it("requires ownership before a check-in can be started", () => {
    walletAddress = FIXTURE_ADDRESSES.heir1;
    render(<CheckInPanel vault={activeVault()} state={derive(activeVault())} />);
    expect(screen.getByRole("button", { name: "Check in now" })).toBeDisabled();
    expect(screen.getByText(/Only the vault owner/i)).toBeInTheDocument();
  });

  it("asks for confirmation and submits the owner check-in", async () => {
    const user = userEvent.setup();
    const fixture = activeVault();
    render(<CheckInPanel vault={fixture} state={derive(fixture)} />);

    await user.click(screen.getByRole("button", { name: "Check in now" }));
    expect(screen.getByText("Confirm check-in")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Sign check-in" }));

    expect(checkInMock).toHaveBeenCalledWith("3");
    expect(await screen.findByText("Transaction confirmed")).toBeInTheDocument();
  });
});

function derive(vault: Vault) {
  const now = new Date();
  return {
    status: vault.status,
    nextCheckInDueAt: vault.nextCheckInDueAt ?? new Date(now.getTime() + 86_400_000).toISOString(),
    graceDeadlineAt: new Date(now.getTime() + 8 * 86_400_000).toISOString(),
    checkInOverdue: false,
    graceElapsed: false,
    guardianApprovalsRemaining: 1,
    activationEligible: false,
  };
}
