import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { FIXTURE_ADDRESSES } from "@/lib/vault/mock-data";
import type { Vault } from "@/lib/vault/types";

const depositMock = vi.fn();
let walletAddress: string = FIXTURE_ADDRESSES.owner;

vi.mock("@/hooks/useWallet", () => ({
  useWallet: () => ({
    address: walletAddress,
    status: "connected",
    networkMatches: true,
  }),
}));

vi.mock("@/hooks/useVault", () => ({
  useVault: () => ({ deposit: depositMock, contractConfigured: true }),
}));

vi.mock("@/lib/sdk/heirvault", () => ({
  createSdkClient: () => ({
    getAssetBalance: vi.fn().mockResolvedValue(0n),
  }),
}));

import { DepositForm } from "./DepositForm";

function activeVault(): Vault {
  const now = new Date();
  return {
    id: "11",
    owner: FIXTURE_ADDRESSES.owner,
    name: "Deposit vault",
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

describe("DepositForm", () => {
  beforeEach(() => {
    walletAddress = FIXTURE_ADDRESSES.owner;
    depositMock.mockReset();
    depositMock.mockResolvedValue({ phase: "success", hash: "tx", ledger: 1 });
  });

  it("disables deposits for non-owners", () => {
    walletAddress = FIXTURE_ADDRESSES.heir1;
    render(<DepositForm vault={activeVault()} available="50" />);
    expect(screen.getByRole("button", { name: "Deposit XLM" })).toBeDisabled();
    expect(screen.getByText(/Only the vault owner can deposit/i)).toBeInTheDocument();
  });

  it("rejects amounts above the available balance and submits valid deposits", async () => {
    const user = userEvent.setup();
    render(<DepositForm vault={activeVault()} available="50" />);

    const input = screen.getByLabelText(/Amount/i);
    await user.type(input, "99");
    const submit = screen.getByRole("button", { name: "Deposit XLM" });
    await user.click(submit);
    expect(screen.getByText(/exceeds/i)).toBeInTheDocument();
    expect(depositMock).not.toHaveBeenCalled();

    await user.clear(input);
    await user.type(input, "5");
    await user.click(screen.getByRole("button", { name: "Deposit XLM" }));
    expect(depositMock).toHaveBeenCalledWith("11", "5");
    expect(await screen.findByText("Transaction confirmed")).toBeInTheDocument();
  });
});
