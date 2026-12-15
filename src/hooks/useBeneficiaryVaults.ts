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
  const [vaultIds, setVaultIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!address) {
      setVaultIds([]);
      setLoading(false);
      setError(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);

    async function discover() {
      try {
        const client = createSdkClient({ address: address! });
        const ids = await client.getAllVaultsByBeneficiary(address!);
        const normalised = ids.map((id) => String(id));
        if (cancelled) return;
        setVaultIds(normalised);
        await Promise.all(
          normalised.map((id) =>
            fetchVault(id).catch(() => null),
          ),
        );
      } catch (discoverError) {
        if (!cancelled) {
          setError(
            discoverError instanceof Error
              ? discoverError.message
              : "Beneficiary vaults could not be discovered.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void discover();
    return () => {
      cancelled = true;
    };
  }, [address, fetchVault]);

  return { vaultIds, loading, error };
}
