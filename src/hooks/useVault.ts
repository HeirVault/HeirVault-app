"use client";

/**
 * Vault state + actions.
 *
 * Every blockchain write funnels through {@link runOperations} and
 * {@link execute}, which enforce the honesty rules globally:
 *
 *   1. no contract id    → `not-configured`, no network call is made;
 *   2. no wallet / wrong network → `failed` with a clear message;
 *   3. simulation fails  → `failed` with the contract's error;
 *   4. user rejects      → `rejected`, never success;
 *   5. `success` is only reported when Soroban RPC confirms the hash.
 *
 * Vault records in the repository are only updated after (5).
 *
 * Deployment is a multi-step flow that mirrors the contract's actual workflow:
 * `create_vault` returns a numeric vault id, so that id is read back from the
 * confirmed transaction before beneficiaries, guardians and the first deposit
 * are submitted against it.
 */

import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useWallet } from "@/hooks/useWallet";
import {
  activationModeFromTrigger,
  ContractNotConfiguredError,
  getContractConfig,
  isContractConfigured,
} from "@/lib/stellar/contract";
import { getTransactionUrl } from "@/lib/stellar/explorer";
import { getNetworkConfig } from "@/lib/stellar/network";
import {
  ConfirmationTimeoutError,
  HeirVaultContractError,
  SimulationError,
  TransactionFailedError,
  WalletRejectedError,
  type ActivationMode,
  type HeirVaultClient,
  type TransactionPhase as SdkTransactionPhase,
  type TxSuccess,
} from "heirvault-sdk";

import { mergeFetchedVaults } from "@/hooks/vaultCache";
import { createSdkClient } from "@/lib/sdk/heirvault";
import {
  IDLE_TRANSACTION,
  type TransactionState,
  type TransactionPhase,
} from "@/lib/stellar/transactions";
import { deriveVaultState, fromBaseUnits, toBaseUnits } from "@/lib/vault/calculations";
import {
  createDefaultRepository,
  createVaultFromDraft,
  type VaultDataSource,
} from "@/lib/vault/repository";
import type { Vault, VaultDraft, VaultTransaction, VaultTransactionType } from "@/lib/vault/types";

export interface VaultContextValue {
  vaults: Vault[];
  loading: boolean;
  error: string | null;
  dataSource: VaultDataSource;
  /** True when the repository is serving development fixtures. */
  isDevelopmentData: boolean;
  contractConfigured: boolean;
  networkLabel: string;
  transaction: TransactionState;
  refresh: () => Promise<void>;
  getVault: (id: string) => Vault | undefined;
  /** Read one vault by id from the active repository when it is not cached. */
  fetchVault: (id: string) => Promise<Vault | null>;
  /** Persist a locally-configured draft. Never implies on-chain state. */
  saveDraft: (draft: VaultDraft, owner: string) => Promise<Vault>;
  saveVault: (vault: Vault) => Promise<void>;
  removeVault: (id: string) => Promise<void>;
  resetTransaction: () => void;
  deployVault: (vaultId: string) => Promise<TransactionState>;
  checkIn: (vaultId: string) => Promise<TransactionState>;
  deposit: (vaultId: string, amount: string) => Promise<TransactionState>;
  cancelVault: (vaultId: string) => Promise<TransactionState>;
  approveActivation: (vaultId: string) => Promise<TransactionState>;
  triggerActivation: (vaultId: string) => Promise<TransactionState>;
  claim: (vaultId: string, beneficiaryAddress: string) => Promise<TransactionState>;
  withdraw: (vaultId: string, amount: string) => Promise<TransactionState>;
  addBeneficiary: (
    vaultId: string,
    beneficiaryAddress: string,
    allocationBps: number,
    label?: string,
  ) => Promise<TransactionState>;
  updateBeneficiary: (
    vaultId: string,
    beneficiaryAddress: string,
    allocationBps: number,
  ) => Promise<TransactionState>;
  removeBeneficiary: (vaultId: string, beneficiaryAddress: string) => Promise<TransactionState>;
}

const VaultContext = createContext<VaultContextValue | null>(null);

const NOT_CONFIGURED =
  "No HeirVault contract is configured in this environment. Set NEXT_PUBLIC_HEIRVAULT_CONTRACT_ID.";

/** Map an SDK transaction phase onto the app's UI phase vocabulary. */
function mapSdkPhase(phase: SdkTransactionPhase): TransactionPhase {
  switch (phase) {
    case "awaiting-signature":
      return "awaiting-signature";
    case "submitted":
    case "confirming":
      return "submitted";
    case "pending":
      return "pending";
    case "success":
      return "success";
    case "failed":
      return "failed";
    case "rejected":
      return "rejected";
    default:
      return "building";
  }
}

function toTransactionState(error: unknown): TransactionState {
  if (error instanceof ContractNotConfiguredError) {
    return { phase: "not-configured", error: error.message };
  }
  if (error instanceof WalletRejectedError) {
    return { phase: "rejected", error: error.message };
  }
  if (error instanceof ConfirmationTimeoutError) {
    return { phase: "pending", hash: error.hash, error: error.message };
  }
  if (error instanceof TransactionFailedError) {
    return {
      phase: "failed",
      hash: error.hash,
      error: humanizeContractError(error),
    };
  }
  if (error instanceof SimulationError) {
    return { phase: "failed", error: `The contract rejected this call: ${error.message}` };
  }
  if (error instanceof HeirVaultContractError) {
    return { phase: "failed", error: `The contract rejected this call: ${error.message}` };
  }
  return {
    phase: "failed",
    error: error instanceof Error ? error.message : "The transaction could not be completed.",
  };
}

/** Add an actionable hint for the most common contract error categories. */
function humanizeContractError(error: Error): string {
  const message = error.message;
  if (/not authorized|require_auth|unauthorized/i.test(message)) {
    return `${message} Only the account authorized by the contract can perform this action.`;
  }
  if (/insufficient|balance/i.test(message)) {
    return `${message} Check that your wallet holds enough of the asset and the account reserve.`;
  }
  if (/not eligible|#34/i.test(message)) {
    return `${message} The vault's activation conditions are not satisfied yet.`;
  }
  return message;
}

/** Outcome of one SDK write round trip. */
type SdkOutcome<T> =
  | { ok: true; result: TxSuccess<T> }
  | { ok: false; state: TransactionState };

/** Guards shared by every write action. */
type Preflight =
  | { vault: Vault; address: string }
  | { state: TransactionState };

function failure(error: string): TransactionState {
  return { phase: "failed", error };
}

function recordTransaction(vault: Vault, transaction: VaultTransaction): Vault {
  return { ...vault, transactions: [...vault.transactions, transaction] };
}

function historyEntry(
  type: VaultTransactionType,
  result: Pick<TxSuccess<unknown>, "hash" | "ledger">,
  timestamp = new Date().toISOString(),
): VaultTransaction {
  return {
    hash: result.hash,
    type,
    status: "success",
    ledger: result.ledger,
    timestamp,
    explorerUrl: getTransactionUrl(result.hash) ?? undefined,
  };
}

export function VaultProvider({ children }: { children: ReactNode }) {
  const wallet = useWallet();
  const signWithWallet = wallet.sign;
  const [vaults, setVaults] = useState<Vault[]>([]);
  const fetchedIdsRef = useRef<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [transaction, setTransaction] = useState<TransactionState>(IDLE_TRANSACTION);

  const contractConfig = useMemo(() => getContractConfig(), []);
  const network = useMemo(() => getNetworkConfig(), []);
  const contractConfigured = isContractConfigured();

  // The repository needs the owner's address to read `get_vaults_by_owner`, so
  // it is re-created when the connected wallet changes.
  const repository = useMemo(
    () => createDefaultRepository({ owner: wallet.address ?? undefined }),
    [wallet.address],
  );

  const refresh = useCallback(async () => {
    if (!wallet.address && repository.source === "soroban-contract") {
      setVaults([]);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const listed = await repository.list();
      setVaults((current) => mergeFetchedVaults(listed, current, fetchedIdsRef.current));
    } catch (listError) {
      setVaults([]);
      setError(
        listError instanceof Error
          ? listError.message
          : "Vaults could not be loaded from the configured source.",
      );
    } finally {
      setLoading(false);
    }
  }, [repository, wallet.address]);

  useEffect(() => {
    fetchedIdsRef.current = new Set();
    void refresh();
  }, [refresh]);

  const getVault = useCallback(
    (id: string) => vaults.find((vault) => vault.id === id),
    [vaults],
  );

  const fetchVault = useCallback(
    async (id: string) => {
      const fetched = await repository.get(id);
      if (fetched) {
        fetchedIdsRef.current.add(fetched.id);
        setVaults((current) =>
          current.some((entry) => entry.id === fetched.id)
            ? current.map((entry) => (entry.id === fetched.id ? fetched : entry))
            : [...current, fetched],
        );
      }
      return fetched;
    },
    [repository],
  );

  const saveVault = useCallback(
    async (vault: Vault) => {
      await repository.save(vault);
      setVaults((current) => {
        const index = current.findIndex((entry) => entry.id === vault.id);
        if (index < 0) return [...current, vault];
        const next = [...current];
        next[index] = vault;
        return next;
      });
    },
    [repository],
  );

  const removeVault = useCallback(
    async (id: string) => {
      await repository.remove(id);
      setVaults((current) => current.filter((vault) => vault.id !== id));
    },
    [repository],
  );

  const saveDraft = useCallback(
    async (draft: VaultDraft, owner: string) => {
      // Local ids are never numeric, which is how the rest of the app tells a
      // draft apart from a vault that exists on-chain.
      const vault = createVaultFromDraft(draft, owner, { id: `local_${Date.now().toString(36)}` });
      await saveVault(vault);
      return vault;
    },
    [saveVault],
  );

  /** Checks that must pass before any write action is attempted. */
  const preflight = useCallback(
    (vaultId: string): Preflight => {
      if (!contractConfigured) {
        return { state: { phase: "not-configured", error: NOT_CONFIGURED } };
      }
      const vault = vaults.find((entry) => entry.id === vaultId);
      if (!vault) {
        return { state: failure("Vault not found.") };
      }
      if (!/^\d+$/.test(vault.id)) {
        return { state: failure("This vault has not been deployed to the network yet.") };
      }
      if (!wallet.address) {
        return { state: failure("Connect a Stellar wallet before submitting transactions.") };
      }
      if (!wallet.networkMatches) {
        return {
          state: failure(
            `Your wallet is on a different network. Switch it to ${network.label}.`,
          ),
        };
      }
      return { vault, address: wallet.address };
    },
    [contractConfigured, network.label, vaults, wallet.address, wallet.networkMatches],
  );

  const preflightDraft = useCallback(
    (vaultId: string): Preflight => {
      if (!contractConfigured) {
        return { state: { phase: "not-configured", error: NOT_CONFIGURED } };
      }
      const vault = vaults.find((entry) => entry.id === vaultId);
      if (!vault) {
        return { state: failure("Vault not found.") };
      }
      if (/^\d+$/.test(vault.id)) {
        return {
          state: failure(`This vault is already deployed on-chain as vault ${vault.id}.`),
        };
      }
      if (!wallet.address) {
        return { state: failure("Connect a Stellar wallet before submitting transactions.") };
      }
      if (!wallet.networkMatches) {
        return {
          state: failure(
            `Your wallet is on a different network. Switch it to ${network.label}.`,
          ),
        };
      }
      return { vault, address: wallet.address };
    },
    [contractConfigured, network.label, vaults, wallet.address, wallet.networkMatches],
  );

  /** Re-read the vault after a confirmed write so chain state wins. */
  const refreshAfterWrite = useCallback(
    async (vaultId: string) => {
      try {
        const fresh = await repository.get(vaultId);
        if (fresh) {
          await saveVault(fresh);
          return fresh;
        }
      } catch {
        // The write is already confirmed and saved locally; a failed refresh
        // must not turn a success into a failure. The next manual refresh retries.
      }
      return null;
    },
    [repository, saveVault],
  );

  /**
   * Run one official-SDK write (simulate → sign → submit → confirm).
   *
   * Phases are mirrored into the UI transaction state; errors are mapped onto
   * the app's honest terminal states. Rejection, timeout and failure are never
   * reported as success.
   */
  const runSdk = useCallback(
    async <T,>(
      address: string,
      action: (
        client: HeirVaultClient,
        onPhase: (phase: SdkTransactionPhase) => void,
      ) => Promise<TxSuccess<T>>,
    ): Promise<SdkOutcome<T>> => {
      setTransaction({ phase: "building", timestamp: new Date().toISOString() });
      try {
        const client = createSdkClient({
          address,
          sign: (envelope) => signWithWallet(envelope),
        });
        const result = await action(client, (phase) => {
          setTransaction({ phase: mapSdkPhase(phase), timestamp: new Date().toISOString() });
        });
        return { ok: true, result };
      } catch (actionError) {
        const state = toTransactionState(actionError);
        setTransaction(state);
        return { ok: false, state };
      }
    },
    [signWithWallet],
  );

  /**
   * A single-transaction action backed by an official SDK client method.
   *
   * @param mutate Applied locally only after on-chain confirmation, then the
   *               vault is re-read from the contract.
   */
  const executeSdk = useCallback(
    async <T,>(
      vaultId: string,
      type: VaultTransactionType,
      action: (
        client: HeirVaultClient,
        address: string,
        onPhase: (phase: SdkTransactionPhase) => void,
      ) => Promise<TxSuccess<T>>,
      mutate: (vault: Vault, hash: string, ledger?: number) => Vault,
    ): Promise<TransactionState> => {
      const prepared = preflight(vaultId);
      if ("state" in prepared) {
        setTransaction(prepared.state);
        return prepared.state;
      }
      const { vault, address } = prepared;

      const outcome = await runSdk(address, (client, onPhase) =>
        action(client, address, onPhase),
      );
      if (!outcome.ok) {
        setTransaction(outcome.state);
        return outcome.state;
      }

      const { result } = outcome;
      const updated = recordTransaction(
        mutate(vault, result.hash, result.ledger),
        historyEntry(type, result),
      );
      await saveVault(updated);
      const fresh = await refreshAfterWrite(vault.id);

      const state: TransactionState = {
        phase: "success",
        hash: result.hash,
        ledger: result.ledger,
        timestamp: new Date().toISOString(),
      };
      setTransaction(state);
      if (fresh) {
        setVaults((current) =>
          current.map((entry) => (entry.id === fresh.id ? fresh : entry)),
        );
      }
      return state;
    },
    [preflight, refreshAfterWrite, runSdk, saveVault],
  );

  /**
   * Deploy a draft through the SDK's official client methods:
   * `createVault` → configure beneficiaries/guardians → optional first deposit.
   *
   * Each step is confirmed before the next begins, and success is only
   * reported once every requested step has been confirmed. The created vault is
   * persisted as soon as its id is known, so a later failure never loses it.
   */
  const deployVault = useCallback(
    async (vaultId: string): Promise<TransactionState> => {
      const prepared = preflightDraft(vaultId);
      if ("state" in prepared) {
        setTransaction(prepared.state);
        return prepared.state;
      }
      const { vault, address } = prepared;

      const assetContractId = vault.asset.contractId || contractConfig.assetContractId || "";
      if (!assetContractId) {
        const state = failure(
          "No asset contract is configured for this vault. Set NEXT_PUBLIC_USDC_CONTRACT_ID.",
        );
        setTransaction(state);
        return state;
      }

      // ── Step 1: createVault(owner, asset, mode, check_in, grace) → u64 ──
      const created = await runSdk(address, (client, onPhase) =>
        client.createVault(
          {
            owner: address,
            asset: assetContractId,
            activationMode: activationModeFromTrigger(vault.activation.trigger) as ActivationMode,
            checkInPeriodSeconds: Math.round(vault.activation.checkInIntervalDays * 86_400),
            gracePeriodSeconds: Math.round(vault.activation.gracePeriodDays * 86_400),
          },
          { onPhase },
        ),
      );
      if (!created.ok) {
        setTransaction(created.state);
        return created.state;
      }

      const onChainId = created.result.value.toString();
      if (!/^\d+$/.test(onChainId)) {
        const state: TransactionState = {
          phase: "failed",
          hash: created.result.hash,
          error: `The vault was created (transaction ${created.result.hash}) but returned an invalid id.`,
        };
        setTransaction(state);
        return state;
      }

      const deployed: Vault = {
        ...vault,
        id: onChainId,
        contractId: contractConfig.contractId ?? undefined,
        status: "active",
        lastCheckInAt: new Date().toISOString(),
        transactions: [...vault.transactions, historyEntry("deploy", created.result)],
      };
      deployed.nextCheckInDueAt = deriveVaultState(deployed, new Date()).nextCheckInDueAt;

      try {
        await removeVault(vault.id);
        await saveVault(deployed);
      } catch (persistError) {
        const state: TransactionState = {
          phase: "failed",
          hash: created.result.hash,
          error:
            `Vault ${onChainId} was created (transaction ${created.result.hash}) but could not be ` +
            `saved locally: ${persistError instanceof Error ? persistError.message : String(persistError)}`,
        };
        setTransaction(state);
        return state;
      }

      const amend = (base: TransactionState, step: string): TransactionState => ({
        ...base,
        vaultId: onChainId,
        error:
          `Vault ${onChainId} was created (transaction ${created.result.hash}), but ${step}: ` +
          `${base.error ?? "unknown error"}`,
      });

      const runStep = async <T,>(
        type: VaultTransactionType,
        step: string,
        action: (
          client: HeirVaultClient,
          onPhase: (phase: SdkTransactionPhase) => void,
        ) => Promise<TxSuccess<T>>,
      ): Promise<{ ok: true } | { ok: false; state: TransactionState }> => {
        const outcome = await runSdk(address, action);
        if (!outcome.ok) {
          const state = amend(outcome.state, step);
          setTransaction(state);
          return { ok: false, state };
        }
        deployed.transactions = recordTransaction(
          deployed,
          historyEntry(type, outcome.result),
        ).transactions;
        try {
          await saveVault(deployed);
        } catch {
          // Local overlay failure is reported by the caller's next persistence attempt.
        }
        return { ok: true };
      };

      // ── Step 2: beneficiaries, guardians and threshold ──
      for (const beneficiary of vault.beneficiaries) {
        const step = await runStep("beneficiary-update", "adding a beneficiary failed", (client, onPhase) =>
          client.addBeneficiary(onChainId, beneficiary.address, beneficiary.allocationBps, { onPhase }),
        );
        if (!step.ok) return step.state;
      }
      for (const guardian of vault.guardians) {
        const step = await runStep("guardian-update", "adding a guardian failed", (client, onPhase) =>
          client.addGuardian(onChainId, guardian.address, { onPhase }),
        );
        if (!step.ok) return step.state;
      }
      if (vault.guardians.length > 0) {
        const step = await runStep(
          "guardian-update",
          "setting the guardian threshold failed",
          (client, onPhase) =>
            client.setGuardianThreshold(onChainId, vault.activation.guardianThreshold, { onPhase }),
        );
        if (!step.ok) return step.state;
      }

      // ── Step 3: first deposit (the contract creates the vault unfunded) ──
      const amount = toBaseUnits(vault.asset.amount || "0", vault.asset.decimals);
      if (amount > 0n) {
        const step = await runStep("deposit", "the first deposit failed", (client, onPhase) =>
          client.deposit(onChainId, amount, { assetContractId, onPhase }),
        );
        if (!step.ok) return step.state;
        deployed.asset = { ...deployed.asset, amount: vault.asset.amount };
        try {
          await saveVault(deployed);
        } catch {
          // covered by the final refresh below
        }
      }

      await refreshAfterWrite(onChainId);
      const lastEntry = deployed.transactions[deployed.transactions.length - 1];
      const state: TransactionState = {
        phase: "success",
        hash: lastEntry?.hash ?? created.result.hash,
        ledger: lastEntry?.ledger ?? created.result.ledger,
        timestamp: new Date().toISOString(),
        vaultId: onChainId,
      };
      setTransaction(state);
      return state;
    },
    [
      contractConfig.assetContractId,
      contractConfig.contractId,
      preflightDraft,
      refreshAfterWrite,
      removeVault,
      runSdk,
      saveVault,
    ],
  );

  const checkIn = useCallback(
    (vaultId: string) =>
      executeSdk(
        vaultId,
        "check-in",
        (client, _address, onPhase) => client.checkIn(vaultId, { onPhase }),
        (vault) => {
          const withCheckIn: Vault = {
            ...vault,
            lastCheckInAt: new Date().toISOString(),
            status: "active",
          };
          return {
            ...withCheckIn,
            nextCheckInDueAt: deriveVaultState(withCheckIn, new Date()).nextCheckInDueAt,
          };
        },
      ),
    [executeSdk],
  );

  const deposit = useCallback(
    (vaultId: string, amount: string) =>
      executeSdk(
        vaultId,
        "deposit",
        (client, _address, onPhase) => {
          const target = vaults.find((entry) => entry.id === vaultId);
          const decimals = target?.asset.decimals ?? contractConfig.assetDecimals;
          return client.deposit(
            vaultId,
            toBaseUnits(amount, decimals),
            {
              assetContractId:
                target?.asset.contractId || contractConfig.assetContractId || undefined,
              onPhase,
            },
          );
        },
        (vault) => {
          const decimals = vault.asset.decimals;
          const next = toBaseUnits(vault.asset.amount || "0", decimals) + toBaseUnits(amount, decimals);
          return {
            ...vault,
            asset: { ...vault.asset, amount: fromBaseUnits(next, decimals) },
          };
        },
      ),
    [contractConfig.assetContractId, contractConfig.assetDecimals, executeSdk, vaults],
  );

  const withdraw = useCallback(
    (vaultId: string, amount: string) =>
      executeSdk(
        vaultId,
        "withdraw",
        (client, _address, onPhase) => {
          const target = vaults.find((entry) => entry.id === vaultId);
          const decimals = target?.asset.decimals ?? contractConfig.assetDecimals;
          return client.withdraw(vaultId, toBaseUnits(amount, decimals), { onPhase });
        },
        (vault) => {
          const decimals = vault.asset.decimals;
          const current = toBaseUnits(vault.asset.amount || "0", decimals);
          const delta = toBaseUnits(amount, decimals);
          const remaining = current > delta ? current - delta : 0n;
          return {
            ...vault,
            asset: { ...vault.asset, amount: fromBaseUnits(remaining, decimals) },
          };
        },
      ),
    [contractConfig.assetDecimals, executeSdk, vaults],
  );

  const cancelVault = useCallback(
    (vaultId: string) =>
      executeSdk(
        vaultId,
        "cancel",
        (client, _address, onPhase) => client.cancelVault(vaultId, { onPhase }),
        (vault) => ({ ...vault, status: "cancelled", cancelledAt: new Date().toISOString() }),
      ),
    [executeSdk],
  );

  /** A guardian records its approval of the current activation attempt. */
  const approveActivation = useCallback(
    (vaultId: string) =>
      executeSdk(
        vaultId,
        "guardian-approval",
        (client, address, onPhase) => client.guardianApprove(vaultId, address, { onPhase }),
        (vault) => vault,
      ),
    [executeSdk],
  );

  /** Permissionless `activate_vault`; the contract re-checks every condition. */
  const triggerActivation = useCallback(
    (vaultId: string) =>
      executeSdk(
        vaultId,
        "activation",
        (client, _address, onPhase) => client.activateVault(vaultId, { onPhase }),
        (vault) => ({ ...vault, status: "triggered", activatedAt: new Date().toISOString() }),
      ),
    [executeSdk],
  );

  const claim = useCallback(
    (vaultId: string, beneficiaryAddress: string) =>
      executeSdk(
        vaultId,
        "claim",
        (client, _address, onPhase) => client.claim(vaultId, beneficiaryAddress, { onPhase }),
        (vault, hash) => ({
          ...vault,
          claims: (vault.claims ?? []).map((entry) =>
            entry.address === beneficiaryAddress
              ? {
                  ...entry,
                  status: "claimed" as const,
                  claimTxHash: hash,
                  claimedAt: new Date().toISOString(),
                }
              : entry,
          ),
        }),
      ),
    [executeSdk],
  );

  const addBeneficiary = useCallback(
    (vaultId: string, beneficiaryAddress: string, allocationBps: number, label?: string) =>
      executeSdk(
        vaultId,
        "beneficiary-update",
        (client, _address, onPhase) =>
          client.addBeneficiary(vaultId, beneficiaryAddress, allocationBps, { onPhase }),
        (vault) => ({
          ...vault,
          beneficiaries: [
            ...vault.beneficiaries,
            {
              id: `b_${beneficiaryAddress.slice(0, 10)}`,
              address: beneficiaryAddress,
              allocationBps,
              label: label?.trim() || undefined,
            },
          ],
        }),
      ),
    [executeSdk],
  );

  const updateBeneficiary = useCallback(
    (vaultId: string, beneficiaryAddress: string, allocationBps: number) =>
      executeSdk(
        vaultId,
        "beneficiary-update",
        (client, _address, onPhase) =>
          client.updateBeneficiary(vaultId, beneficiaryAddress, allocationBps, { onPhase }),
        (vault) => ({
          ...vault,
          beneficiaries: vault.beneficiaries.map((beneficiary) =>
            beneficiary.address === beneficiaryAddress
              ? { ...beneficiary, allocationBps }
              : beneficiary,
          ),
        }),
      ),
    [executeSdk],
  );

  const removeBeneficiary = useCallback(
    (vaultId: string, beneficiaryAddress: string) =>
      executeSdk(
        vaultId,
        "beneficiary-update",
        (client, _address, onPhase) =>
          client.removeBeneficiary(vaultId, beneficiaryAddress, { onPhase }),
        (vault) => ({
          ...vault,
          beneficiaries: vault.beneficiaries.filter(
            (beneficiary) => beneficiary.address !== beneficiaryAddress,
          ),
        }),
      ),
    [executeSdk],
  );

  const value = useMemo<VaultContextValue>(
    () => ({
      vaults,
      loading,
      error,
      dataSource: repository.source,
      isDevelopmentData: repository.source === "development-fixtures",
      contractConfigured,
      networkLabel: network.label,
      transaction,
      refresh,
      getVault,
      fetchVault,
      saveDraft,
      saveVault,
      removeVault,
      resetTransaction: () => setTransaction(IDLE_TRANSACTION),
      deployVault,
      checkIn,
      deposit,
      cancelVault,
      approveActivation,
      triggerActivation,
      claim,
      withdraw,
      addBeneficiary,
      updateBeneficiary,
      removeBeneficiary,
    }),
    [
      vaults,
      loading,
      error,
      repository.source,
      contractConfigured,
      network.label,
      transaction,
      refresh,
      getVault,
      fetchVault,
      saveDraft,
      saveVault,
      removeVault,
      deployVault,
      checkIn,
      deposit,
      cancelVault,
      approveActivation,
      triggerActivation,
      claim,
      withdraw,
      addBeneficiary,
      updateBeneficiary,
      removeBeneficiary,
    ],
  );

  // `createElement` keeps this file free of JSX so it can remain a `.ts` module.
  return createElement(VaultContext.Provider, { value }, children);
}

export function useVaultContext(): VaultContextValue {
  const context = useContext(VaultContext);
  if (!context) {
    throw new Error("useVault must be used within a <VaultProvider>.");
  }
  return context;
}

/** Access the full vault store. */
export function useVault(): VaultContextValue {
  return useVaultContext();
}

/**
 * Select a single vault by id, with its derived live state.
 * Returns `null` while loading or when the id is unknown.
 */
export function useVaultById(id: string | undefined) {
  const { getVault, fetchVault, loading } = useVaultContext();
  const vault = id ? getVault(id) : undefined;
  const [resolving, setResolving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!id || vault) {
      setResolving(false);
      return;
    }
    let cancelled = false;
    setResolving(true);
    setLoadError(null);
    fetchVault(id)
      .catch((error) => {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : "The vault could not be loaded.");
        }
      })
      .finally(() => {
        if (!cancelled) setResolving(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchVault, id, vault]);

  return useMemo(() => {
    const busy = loading || resolving;
    if (!vault) {
      return {
        vault: null,
        state: null,
        loading: busy,
        error: loadError,
        notFound: !busy && !!id && !loadError,
      };
    }
    return { vault, state: deriveVaultState(vault), loading: busy, error: null, notFound: false };
  }, [id, loadError, loading, resolving, vault]);
}
