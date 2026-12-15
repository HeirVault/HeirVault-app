import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { FIXTURE_ADDRESSES } from "@/lib/vault/mock-data";
import type { Vault } from "@/lib/vault/types";

const addMock = vi.fn();
const updateMock = vi.fn();
const removeMock = vi.fn();

vi.mock("@/hooks/useWallet", () => ({
  useWallet: () => ({ address: FIXTURE_ADDRESSES.owner, networkMatches: true }),
}));

vi.mock("@/hooks/useVault", () => ({
  useVault: () => ({
    contractConfigured: true,
    addBeneficiary: addMock,
    updateBeneficiary: updateMock,
    removeBeneficiary: removeMock,
  }),
}));

import { BeneficiaryManager } from "./BeneficiaryManager";

function activeVault(shares: number[]): Vault {
  const now = new Date();
  return {
    id: "7",
    owner: FIXTURE_ADDRESSES.owner,
    name: "Family vault",
    status: "active",
    network: "testnet",
    createdAt: now.toISOString(),
    lastCheckInAt: now.toISOString(),
    nextCheckInDueAt: new Date(now.getTime() + 86_400_000).toISOString(),
    asset: { contractId: "", symbol: "XLM", decimals: 7, amount: "10" },
    beneficiaries: shares.map((bps, index) => ({
      id: `b${index}`,
      address: index === 0 ? FIXTURE_ADDRESSES.heir1 : index === 1 ? FIXTURE_ADDRESSES.heir2 : FIXTURE_ADDRESSES.heir3,
      allocationBps: bps,
    })),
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

function clickDialogButton(name: string) {
  const dialog = screen.getByRole("dialog");
  const button = Array.from(dialog.querySelectorAll("button")).find(
    (candidate) => candidate.textContent?.trim() === name,
  );
  if (!button) throw new Error(`Missing dialog button ${name}`);
  return button;
}

describe("BeneficiaryManager", () => {
  beforeEach(() => {
    addMock.mockReset().mockResolvedValue({ phase: "success", hash: "h", ledger: 1 });
    updateMock.mockReset().mockResolvedValue({ phase: "success", hash: "h", ledger: 1 });
    removeMock.mockReset().mockResolvedValue({ phase: "success", hash: "h", ledger: 1 });
  });

  it("submits an on-chain update for a beneficiary share", async () => {
    const user = userEvent.setup();
    render(<BeneficiaryManager vault={activeVault([5000, 3000])} />);

    const firstShare = screen.getAllByLabelText("New share (%)")[0];
    await user.clear(firstShare);
    await user.type(firstShare, "55");
    await user.click(screen.getAllByRole("button", { name: "Update share" })[0]);
    await user.click(clickDialogButton("Update share"));

    expect(updateMock).toHaveBeenCalledWith("7", FIXTURE_ADDRESSES.heir1, 5500);
    expect(await screen.findByText("Transaction confirmed")).toBeInTheDocument();
  });

  it("adds a beneficiary only when unallocated share and a valid address exist", async () => {
    const user = userEvent.setup();
    render(<BeneficiaryManager vault={activeVault([5000])} />);

    await user.type(screen.getByLabelText(/Stellar address/), "not-an-address");
    await user.type(screen.getByLabelText(/^Share \(%\)/), "50");
    await user.click(screen.getByRole("button", { name: "Add beneficiary" }));
    expect(addMock).not.toHaveBeenCalled();
    expect(screen.getByText(/valid Stellar account address/i)).toBeInTheDocument();

    await user.clear(screen.getByLabelText(/Stellar address/));
    await user.type(screen.getByLabelText(/Stellar address/), FIXTURE_ADDRESSES.heir2);
    await user.click(screen.getByRole("button", { name: "Add beneficiary" }));
    await user.click(clickDialogButton("Add beneficiary"));

    expect(addMock).toHaveBeenCalledWith("7", FIXTURE_ADDRESSES.heir2, 5000, "");
  });

  it("removes a beneficiary through a destructive confirmation", async () => {
    const user = userEvent.setup();
    render(<BeneficiaryManager vault={activeVault([10000])} />);

    await user.click(screen.getAllByRole("button", { name: "Remove" })[0]);
    await user.click(clickDialogButton("Remove beneficiary"));
    expect(removeMock).toHaveBeenCalledWith("7", FIXTURE_ADDRESSES.heir1);
  });
});
