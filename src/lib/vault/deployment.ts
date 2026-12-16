import { fromBaseUnits, toBaseUnits } from "./calculations";
import type { PendingSetup, Vault } from "./types";

export interface ChainSetupSnapshot {
  beneficiaries: Map<string, number>;
  guardians: Set<string>;
  guardianThreshold: number;
  balanceUnits: bigint;
}

export const EMPTY_CHAIN_SETUP: ChainSetupSnapshot = {
  beneficiaries: new Map(),
  guardians: new Set(),
  guardianThreshold: 0,
  balanceUnits: 0n,
};

export type PendingSetupStep =
  | {
      kind: "add-beneficiary";
      address: string;
      allocationBps: number;
      failureMessage: string;
    }
  | {
      kind: "update-beneficiary";
      address: string;
      allocationBps: number;
      failureMessage: string;
    }
  | { kind: "add-guardian"; address: string; failureMessage: string }
  | { kind: "set-guardian-threshold"; threshold: number; failureMessage: string }
  | {
      kind: "deposit";
      amountUnits: bigint;
      amount: string;
      failureMessage: string;
    };

export function createPendingSetup(vault: Vault, createTxHash: string): PendingSetup {
  return {
    createTxHash,
    startedAt: new Date().toISOString(),
    assetContractId: vault.asset.contractId,
    assetDecimals: vault.asset.decimals,
    depositAmount: vault.asset.amount || "0",
    beneficiaries: vault.beneficiaries.map((beneficiary) => ({
      address: beneficiary.address,
      allocationBps: beneficiary.allocationBps,
    })),
    guardians: vault.guardians.map((guardian) => guardian.address),
    guardianThreshold:
      vault.guardians.length > 0 ? vault.activation.guardianThreshold : 0,
  };
}

export function snapshotFromVault(
  vault: Pick<Vault, "beneficiaries" | "guardians" | "activation" | "asset">,
): ChainSetupSnapshot {
  return {
    beneficiaries: new Map(
      vault.beneficiaries.map((beneficiary) => [beneficiary.address, beneficiary.allocationBps]),
    ),
    guardians: new Set(vault.guardians.map((guardian) => guardian.address)),
    guardianThreshold: vault.activation.guardianThreshold,
    balanceUnits: toBaseUnits(vault.asset.amount || "0", vault.asset.decimals),
  };
}

/**
 * Compare the desired post-creation setup with confirmed chain state and return
 * only the transactions still required. This makes retries idempotent even if a
 * previous transaction was confirmed on-chain but the app lost the response.
 */
export function remainingSetupSteps(
  pending: PendingSetup,
  current: ChainSetupSnapshot,
): PendingSetupStep[] {
  const steps: PendingSetupStep[] = [];

  for (const beneficiary of pending.beneficiaries) {
    const existing = current.beneficiaries.get(beneficiary.address);
    if (existing === undefined) {
      steps.push({
        kind: "add-beneficiary",
        address: beneficiary.address,
        allocationBps: beneficiary.allocationBps,
        failureMessage: `adding beneficiary ${beneficiary.address} failed`,
      });
    } else if (existing !== beneficiary.allocationBps) {
      steps.push({
        kind: "update-beneficiary",
        address: beneficiary.address,
        allocationBps: beneficiary.allocationBps,
        failureMessage: `updating beneficiary ${beneficiary.address} failed`,
      });
    }
  }

  for (const guardian of pending.guardians) {
    if (!current.guardians.has(guardian)) {
      steps.push({
        kind: "add-guardian",
        address: guardian,
        failureMessage: `adding guardian ${guardian} failed`,
      });
    }
  }

  if (
    pending.guardians.length > 0 &&
    current.guardianThreshold !== pending.guardianThreshold
  ) {
    steps.push({
      kind: "set-guardian-threshold",
      threshold: pending.guardianThreshold,
      failureMessage: "setting the guardian threshold failed",
    });
  }

  const desiredUnits = toBaseUnits(pending.depositAmount || "0", pending.assetDecimals);
  if (desiredUnits > current.balanceUnits) {
    const shortfall = desiredUnits - current.balanceUnits;
    steps.push({
      kind: "deposit",
      amountUnits: shortfall,
      amount: fromBaseUnits(shortfall, pending.assetDecimals),
      failureMessage:
        current.balanceUnits === 0n
          ? "the first deposit failed"
          : "the remaining deposit failed",
    });
  }

  return steps;
}
