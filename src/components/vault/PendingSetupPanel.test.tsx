import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { FIXTURE_ADDRESSES } from "@/lib/vault/mock-data";
import type { PendingSetup, Vault } from "@/lib/vault/types";

const deployVaultMock = vi.fn();
let walletAddress: string = FIXTURE_ADDRESSES.owner;

vi.mock("@/hooks/useWallet", () => ({
  useWallet: () => ({
    address: walletAddress,
    status: "connected",
    networkMatches: true,
  }),
}));

vi.mock("@/hooks/useVault", () => ({
  useVault: () => ({ deployVault: deployVaultMock, contractConfigured: true }),
}));

import { PendingSetupPanel } from "./PendingSetupPanel";

function pendingVault(pendingSetup: PendingSetup): Vault {
  const now = new Date().toISOString();
  return {
    id: "42",
    owner: FIXTURE_ADDRESSES.owner,
    name: "Interrupted vault",
    status: "active",
    network: "testnet",
    createdAt: now,
    lastCheckInAt: now,
    nextCheckInDueAt: new Date(Date.now() + 86_400_000).toISOString(),
    asset: { contractId: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC", symbol: "XLM", decimals: 7, amount: "0" },
    beneficiaries: [],
    guardians: [],
    activation: {
      trigger: "missed-check-in",
      checkInIntervalDays: 30,
      gracePeriodDays: 7,
      guardianThreshold: 0,
    },
    activationApprovals: [],
    transactions: [],
    pendingSetup,
  };
}

const pendingSetup: PendingSetup = {
  createTxHash: "a".repeat(64),
  startedAt: new Date().toISOString(),
  assetContractId: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
  assetDecimals: 7,
  depositAmount: "25",
  beneficiaries: [{ address: FIXTURE_ADDRESSES.heir1, allocationBps: 10_000 }],
  guardians: [],
  guardianThreshold: 0,
};

describe("PendingSetupPanel", () => {
  beforeEach(() => {
    walletAddress = FIXTURE_ADDRESSES.owner;
    deployVaultMock.mockReset();
    deployVaultMock.mockResolvedValue({ phase: "success", hash: "b".repeat(64), ledger: 9 });
  });

  it("lists remaining steps and resumes setup for the owner", async () => {
    const user = userEvent.setup();
    render(<PendingSetupPanel vault={pendingVault(pendingSetup)} />);

    expect(screen.getByText(/Vault 42 setup is incomplete/i)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`Add beneficiary ${FIXTURE_ADDRESSES.heir1}`))).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Resume vault setup" }));
    expect(deployVaultMock).toHaveBeenCalledWith("42");
    await waitFor(() => expect(screen.getByText("Transaction confirmed")).toBeInTheDocument());
  });

  it("blocks resuming for non-owners and hides when no setup is pending", () => {
    walletAddress = FIXTURE_ADDRESSES.heir2;
    const { rerender } = render(<PendingSetupPanel vault={pendingVault(pendingSetup)} />);

    expect(screen.getByRole("button", { name: "Resume vault setup" })).toBeDisabled();
    expect(screen.getByText(/Only the vault owner can resume setup/i)).toBeInTheDocument();

    rerender(<PendingSetupPanel vault={{ ...pendingVault(pendingSetup), pendingSetup: undefined }} />);
    expect(screen.queryByText(/setup is incomplete/i)).not.toBeInTheDocument();
  });
});
