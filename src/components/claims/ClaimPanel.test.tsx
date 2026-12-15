import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { FIXTURE_ADDRESSES } from "@/lib/vault/mock-data";
import type { Vault } from "@/lib/vault/types";

const claimMock = vi.fn();

vi.mock("@/hooks/useWallet", () => ({
  useWallet: () => ({
    address: FIXTURE_ADDRESSES.heir1,
    status: "connected",
    networkMatches: true,
  }),
}));

vi.mock("@/hooks/useVault", () => ({
  useVault: () => ({ claim: claimMock, contractConfigured: true }),
}));

import { ClaimPanel } from "./ClaimPanel";

function vault(status: Vault["status"] = "active", activatedAt?: string): Vault {
  const now = new Date().toISOString();
  return {
    id: "9",
    owner: FIXTURE_ADDRESSES.owner,
    name: "Family trust",
    status,
    network: "testnet",
    createdAt: now,
    lastCheckInAt: now,
    activatedAt,
    asset: { contractId: "", symbol: "XLM", decimals: 7, amount: "100" },
    beneficiaries: [
      { id: "b1", address: FIXTURE_ADDRESSES.heir1, allocationBps: 7000 },
      { id: "b2", address: FIXTURE_ADDRESSES.heir2, allocationBps: 3000 },
    ],
    guardians: [],
    activation: {
      trigger: "guardian-approval",
      checkInIntervalDays: 30,
      gracePeriodDays: 7,
      guardianThreshold: 1,
    },
    activationApprovals: [],
    transactions: [],
  };
}

function dialogButton(dialog: HTMLElement, label: string): HTMLElement {
  const match = Array.from(dialog.querySelectorAll("button")).find(
    (button) => button.textContent?.trim() === label,
  );
  if (!match) throw new Error(`Missing dialog button ${label}`);
  return match;
}

describe("ClaimPanel", () => {
  beforeEach(() => {
    claimMock.mockReset();
    claimMock.mockResolvedValue({ phase: "success", hash: "tx", ledger: 1 });
  });

  it("blocks claims before activation and explains why", () => {
    render(<ClaimPanel vault={vault("active")} beneficiary={vault().beneficiaries[0]} />);
    expect(screen.getByRole("button", { name: "Claim assets" })).toBeDisabled();
    expect(screen.getAllByText("Not yet eligible").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/has not met its activation conditions/i).length).toBeGreaterThan(0);
  });

  it("confirms and submits a claim for an activated vault", async () => {
    const user = userEvent.setup();
    const activated = vault("triggered", new Date().toISOString());
    render(<ClaimPanel vault={activated} beneficiary={activated.beneficiaries[0]} />);

    const button = screen.getByRole("button", { name: "Claim assets" });
    expect(button).toBeEnabled();
    await user.click(button);
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("Claim your allocation?");
    expect(dialog).toHaveTextContent("70 XLM");
    await user.click(dialogButton(dialog, "Sign claim"));

    expect(claimMock).toHaveBeenCalledWith("9", FIXTURE_ADDRESSES.heir1);
    expect(await screen.findByText("Transaction confirmed")).toBeInTheDocument();
  });
});
