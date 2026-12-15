"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { DashboardStats } from "@/components/dashboard/DashboardStats";
import { RecentActivity } from "@/components/dashboard/RecentActivity";
import { StatusBanners } from "@/components/layout/StatusBanners";
import { PageHeader } from "@/components/ui/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { VaultFilters, groupVaults, type VaultGroup } from "@/components/vault/VaultFilters";
import { VaultList } from "@/components/vault/VaultList";
import { VaultStatusBadge } from "@/components/vault/VaultStatusBadge";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { AddressDisplay } from "@/components/ui/AddressDisplay";
import { useBeneficiaryVaults } from "@/hooks/useBeneficiaryVaults";
import { deriveVaultState } from "@/lib/vault/calculations";
import { useVault } from "@/hooks/useVault";
import { useWallet } from "@/hooks/useWallet";

export default function DashboardPage() {
  const { vaults, loading, error, refresh } = useVault();
  const { address, status } = useWallet();
  const [group, setGroup] = useState<VaultGroup>("all");

  const ownedVaults = useMemo(() => {
    if (!address) return vaults;
    return vaults.filter((vault) => vault.owner === address);
  }, [address, vaults]);

  const {
    vaultIds: beneficiaryVaultIds,
    loading: beneficiaryLoading,
    error: beneficiaryError,
  } = useBeneficiaryVaults();

  const beneficiaryVaults = useMemo(
    () =>
      beneficiaryVaultIds
        .map((vaultId) => vaults.find((vault) => vault.id === vaultId))
        .filter((vault): vault is NonNullable<typeof vault> => Boolean(vault)),
    [beneficiaryVaultIds, vaults],
  );

  const filtered = useMemo(() => groupVaults(ownedVaults, group), [group, ownedVaults]);

  return (
    <div className="hv-container space-y-8 py-10">
      <PageHeader
        eyebrow="Dashboard"
        title="Your inheritance vaults"
        description="Track protected assets, check-in deadlines and the state of every vault you own."
        actions={
          <>
            <Button variant="outline" onClick={() => void refresh()} loading={loading}>
              Refresh
            </Button>
            <Link
              href="/vault/new"
              className="inline-flex h-10 items-center rounded-lg bg-brand-600 px-4 text-sm font-medium text-white transition hover:bg-brand-700"
            >
              New vault
            </Link>
          </>
        }
      />

      <StatusBanners className="space-y-3" />

      {status !== "connected" && (
        <Alert tone="info" title="Connect a wallet to load your vaults">
          Vault ownership is scoped to your Stellar address. Connect a wallet to read the vaults you own and
          the allocations assigned to you. Public verification remains available without a wallet.
        </Alert>
      )}

      {error && (
        <Alert tone="danger" title="Could not load vaults">
          {error}
        </Alert>
      )}

      <DashboardStats vaults={ownedVaults} />

      <section aria-labelledby="vault-list-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="vault-list-heading" className="text-lg font-semibold text-content-strong">
            Vaults
          </h2>
          <VaultFilters value={group} onChange={setGroup} vaults={ownedVaults} />
        </div>

        <VaultList
          vaults={filtered}
          loading={loading}
          emptyTitle={group === "all" ? "No vaults yet" : "Nothing in this group"}
          emptyDescription={
            status !== "connected"
              ? "Connect your Stellar wallet to read the vaults owned by your address."
              : group === "all"
                ? "Create an inheritance vault to define how your assets reach the people you care about."
                : "No vault currently has this status. Try another filter."
          }
          emptyAction={
            group === "all" ? (
              <Link
                href="/vault/new"
                className="inline-flex h-10 items-center rounded-lg bg-brand-600 px-4 text-sm font-medium text-white transition hover:bg-brand-700"
              >
                Create your first vault
              </Link>
            ) : (
              <Button variant="outline" onClick={() => setGroup("all")}>
                Show all vaults
              </Button>
            )
          }
        />
      </section>

      <RecentActivity vaults={ownedVaults} />

      {address && (
        <Card>
          <CardHeader
            title="Your beneficiary assignments"
            description="Vaults on this network where your wallet is a named beneficiary. Open one to review your allocation and claim eligibility."
          />
          <CardBody className="space-y-4">
            {beneficiaryLoading && (
              <p className="text-sm text-muted" aria-busy="true">
                Reading beneficiary index from the contract…
              </p>
            )}
            {beneficiaryError && (
              <Alert tone="danger" title="Could not read beneficiary assignments">
                {beneficiaryError}
              </Alert>
            )}
            {!beneficiaryLoading && !beneficiaryError && beneficiaryVaults.length === 0 && (
              <p className="text-sm text-muted">
                No vault lists <AddressDisplay address={address} /> as a beneficiary on this network.
              </p>
            )}
            {beneficiaryVaults.length > 0 && (
              <ul className="space-y-3">
                {beneficiaryVaults.map((vault) => {
                  const state = deriveVaultState(vault);
                  return (
                    <li
                      key={vault.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-content-strong">{vault.name}</p>
                        <p className="mt-0.5 font-mono text-xs text-muted">Vault #{vault.id}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <VaultStatusBadge status={state.status} />
                        <Link href={`/inherit/${vault.id}`} className="hv-link text-sm">
                          Open inheritance page
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardBody>
        </Card>
      )}
    </div>
  );
}
