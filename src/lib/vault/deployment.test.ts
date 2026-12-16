import { describe, expect, it } from "vitest";

import {
  createPendingSetup,
  EMPTY_CHAIN_SETUP,
  remainingSetupSteps,
  snapshotFromVault,
  type ChainSetupSnapshot,
} from "./deployment";
import { toBaseUnits } from "./calculations";
import type { Vault } from "./types";

const OWNER = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";
const BENEFICIARY_A = "GBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB";
const BENEFICIARY_B = "GCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC";
const GUARDIAN_A = "GDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD";
const GUARDIAN_B = "GEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEE";

function vaultFixture(): Vault {
  return {
    id: "7",
    owner: OWNER,
    name: "Family vault",
    status: "active",
    network: "testnet",
    createdAt: "2026-01-01T00:00:00.000Z",
    asset: {
      contractId: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
      symbol: "XLM",
      decimals: 7,
      amount: "10",
    },
    beneficiaries: [
      { id: "b1", address: BENEFICIARY_A, allocationBps: 6000, label: "Ada" },
      { id: "b2", address: BENEFICIARY_B, allocationBps: 4000 },
    ],
    guardians: [
      {
        id: "g1",
        address: GUARDIAN_A,
        role: "primary",
        approvalStatus: "pending",
      },
      {
        id: "g2",
        address: GUARDIAN_B,
        role: "backup",
        approvalStatus: "pending",
      },
    ],
    activation: {
      trigger: "guardian-approval",
      checkInIntervalDays: 90,
      gracePeriodDays: 30,
      guardianThreshold: 2,
    },
    activationApprovals: [],
    transactions: [],
  };
}

function snapshot(partial: Partial<ChainSetupSnapshot>): ChainSetupSnapshot {
  return {
    beneficiaries: partial.beneficiaries ?? new Map(),
    guardians: partial.guardians ?? new Set(),
    guardianThreshold: partial.guardianThreshold ?? 0,
    balanceUnits: partial.balanceUnits ?? 0n,
  };
}

describe("createPendingSetup", () => {
  it("captures the full post-creation setup plan", () => {
    const pending = createPendingSetup(vaultFixture(), "create-hash");

    expect(pending.createTxHash).toBe("create-hash");
    expect(pending.assetDecimals).toBe(7);
    expect(pending.depositAmount).toBe("10");
    expect(pending.guardians).toEqual([GUARDIAN_A, GUARDIAN_B]);
    expect(pending.guardianThreshold).toBe(2);
    expect(pending.beneficiaries).toEqual([
      { address: BENEFICIARY_A, allocationBps: 6000 },
      { address: BENEFICIARY_B, allocationBps: 4000 },
    ]);
  });
});

describe("remainingSetupSteps", () => {
  it("returns every setup step for a freshly created vault", () => {
    const pending = createPendingSetup(vaultFixture(), "create-hash");
    const steps = remainingSetupSteps(pending, EMPTY_CHAIN_SETUP);

    expect(steps.map((step) => step.kind)).toEqual([
      "add-beneficiary",
      "add-beneficiary",
      "add-guardian",
      "add-guardian",
      "set-guardian-threshold",
      "deposit",
    ]);
    const deposit = steps[steps.length - 1];
    expect(deposit.kind === "deposit" && deposit.amountUnits).toBe(toBaseUnits("10", 7));
  });

  it("skips confirmed steps, fixes mismatched allocations and deposits only the shortfall", () => {
    const pending = createPendingSetup(vaultFixture(), "create-hash");
    const current = snapshot({
      beneficiaries: new Map([
        [BENEFICIARY_A, 6000],
        [BENEFICIARY_B, 3000],
      ]),
      guardians: new Set([GUARDIAN_A]),
      guardianThreshold: 1,
      balanceUnits: toBaseUnits("4", 7),
    });

    const steps = remainingSetupSteps(pending, current);

    expect(steps).toEqual([
      {
        kind: "update-beneficiary",
        address: BENEFICIARY_B,
        allocationBps: 4000,
        failureMessage: `updating beneficiary ${BENEFICIARY_B} failed`,
      },
      {
        kind: "add-guardian",
        address: GUARDIAN_B,
        failureMessage: `adding guardian ${GUARDIAN_B} failed`,
      },
      {
        kind: "set-guardian-threshold",
        threshold: 2,
        failureMessage: "setting the guardian threshold failed",
      },
      {
        kind: "deposit",
        amountUnits: toBaseUnits("6", 7),
        amount: "6",
        failureMessage: "the remaining deposit failed",
      },
    ]);
  });

  it("returns no steps when chain state already satisfies the plan", () => {
    const pending = createPendingSetup(vaultFixture(), "create-hash");
    const current = snapshot({
      beneficiaries: new Map([
        [BENEFICIARY_A, 6000],
        [BENEFICIARY_B, 4000],
      ]),
      guardians: new Set([GUARDIAN_A, GUARDIAN_B]),
      guardianThreshold: 2,
      balanceUnits: toBaseUnits("10", 7),
    });

    expect(remainingSetupSteps(pending, current)).toEqual([]);
  });

  it("does not deposit again when the chain balance already exceeds the requested deposit", () => {
    const pending = createPendingSetup(vaultFixture(), "create-hash");
    const current = snapshot({
      beneficiaries: new Map([
        [BENEFICIARY_A, 6000],
        [BENEFICIARY_B, 4000],
      ]),
      guardians: new Set([GUARDIAN_A, GUARDIAN_B]),
      guardianThreshold: 2,
      balanceUnits: toBaseUnits("15", 7),
    });

    expect(remainingSetupSteps(pending, current)).toEqual([]);
  });

  it("reads confirmed chain state from a domain vault", () => {
    const current = snapshotFromVault(vaultFixture());

    expect(current.beneficiaries.get(BENEFICIARY_A)).toBe(6000);
    expect(current.guardians.has(GUARDIAN_B)).toBe(true);
    expect(current.guardianThreshold).toBe(2);
    expect(current.balanceUnits).toBe(toBaseUnits("10", 7));
  });
});
