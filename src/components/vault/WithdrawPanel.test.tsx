import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";

import { FIXTURE_ADDRESSES } from "@/lib/vault/mock-data";
import type { Vault } from "@/lib/vault/types";

const withdrawMock = vi.fn();

vi.mock("@/hooks/useWallet", () => ({
  useWallet: () => ({ address: FIXTURE_ADDRESSES.owner, networkMatches: true }),
}));

vi.mock("@/hooks/useVault", () => ({
  useVault: () => ({ withdraw: withdrawMock, contractConfigured: true }),
}));

import { WithdrawPanel } from "./WithdrawPanel";

function cancelledVault(overrides: Partial<Vault> = {}): Vault {
  return {
    id: "42",
    owner: FIXTURE_ADDRESSES.owner,
    name: "Cancelled trust",
    status: "cancelled",
    network: "testnet",
    createdAt: new Date().toISOString(),
    asset: { contractId: "", symbol: "XLM", decimals: 7, amount: "12.5" },
    beneficiaries: [],
    guardians: [],
    activation: {
      trigger: "missed-check-in",
      checkInIntervalDays: 90,
      gracePeriodDays: 30,
      guardianThreshold: 1,
    },
    activationApprovals: [],
    transactions: [],
    ...overrides,
  };
}

describe("WithdrawPanel", () => {
  beforeEach(() => {
    withdrawMock.mockReset();
    withdrawMock.mockResolvedValue({ phase: "success", hash: "abc", ledger: 1 });
  });

  it("is hidden for vaults that are not cancelled", () => {
    render(<WithdrawPanel vault={cancelledVault({ status: "active" })} />);
    expect(screen.queryByText("Withdraw funds")).not.toBeInTheDocument();
  });

  it("validates the amount and submits a confirmed withdrawal", async () => {
    const user = userEvent.setup();
    render(<WithdrawPanel vault={cancelledVault()} />);

    const input = screen.getByLabelText(/Withdraw amount/i);
    await user.type(input, "99");
    await user.click(screen.getByRole("button", { name: "Withdraw XLM" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/exceeds the available balance/i);
    expect(withdrawMock).not.toHaveBeenCalled();

    await user.clear(input);
    await user.type(input, "5");
    await user.click(screen.getByRole("button", { name: "Withdraw XLM" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(withinDialog(dialog, "Sign withdrawal"));
    expect(withdrawMock).toHaveBeenCalledWith("42", "5");
    expect(await screen.findByText("Transaction confirmed")).toBeInTheDocument();
  });

  it("shows, and withholds, funds when the balance is zero", () => {
    render(
      <WithdrawPanel
        vault={cancelledVault({
          asset: { contractId: "", symbol: "XLM", decimals: 7, amount: "0" },
        })}
      />,
    );
    expect(screen.getByText("Nothing left to withdraw")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Withdraw XLM" })).not.toBeInTheDocument();
  });
});

function withinDialog(dialog: HTMLElement, name: string): HTMLElement {
  const buttons = Array.from(dialog.querySelectorAll("button"));
  const match = buttons.find((button) => button.textContent?.trim() === name);
  if (!match) throw new Error(`Dialog button ${name} not found`);
  return match;
}
