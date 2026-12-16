"use client";

import { useEffect, useState } from "react";

import { createSdkClient } from "@/lib/sdk/heirvault";
import { useVault } from "@/hooks/useVault";
import { useWallet } from "@/hooks/useWallet";

/**
 * Discovers the on-chain vaults in which the connected wallet is enrolled as a
 * beneficiary (`get_vaults_by_beneficiary`). Discovery is public read state and
 * is not a claim of eligibility; each vault's activation state is read
 * separately through the repository.
 */
export function useBeneficiaryVaults() {
  const { address } = useWallet();
  const { fetchVault } = useVault();
  const [result, setResult] = useState<{
    address: string;
    vaultIds: string[];
    error: string | null;
  } | null>(null);

  useEffect(() => {
    if (!address) return;
    let cancelled = false;
    const ownerAddress = address;

    async function discover() {
      try {
        const client = createSdkClient({ address: ownerAddress });
        const ids = await client.getAllVaultsByBeneficiary(ownerAddress);
        const normalised = ids.map((id) => String(id));
        if (cancelled) return;
        setResult({ address: ownerAddress, vaultIds: normalised, error: null });
        await Promise.all(
          normalised.map((id) =>
            fetchVault(id).catch(() => null),
          ),
        );
      } catch (discoverError) {
        if (!cancelled) {
          setResult({
            address: ownerAddress,
            vaultIds: [],
            error:
              discoverError instanceof Error
                ? discoverError.message
                : "Beneficiary vaults could not be discovered.",
          });
        }
      }
    }

    void discover();
    return () => {
      cancelled = true;
    };
  }, [address, fetchVault]);

  const current = address && result?.address === address ? result : null;
  const loading = !!address && !current;
  return { vaultIds: current?.vaultIds ?? [], loading, error: current?.error ?? null };
}
