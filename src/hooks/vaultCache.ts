import type { Vault } from "@/lib/vault/types";

/**
 * Merge an owner-scoped list refresh with vaults fetched explicitly by id
 * (shared guardian/beneficiary links). Without this, a concurrent empty owner
 * list would drop the vault being viewed and unmount its interactive panels.
 */
export function mergeFetchedVaults(
  listed: Vault[],
  current: Vault[],
  fetchedIds: ReadonlySet<string>,
): Vault[] {
  const merged = [...listed];
  const seen = new Set(merged.map((vault) => vault.id));
  for (const vault of current) {
    if (fetchedIds.has(vault.id) && !seen.has(vault.id)) {
      merged.push(vault);
      seen.add(vault.id);
    }
  }
  return merged;
}
