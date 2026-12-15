# Frontend Architecture and Component Inventory

## Layering

```
Pages (src/app)
  └─ Providers: WalletProvider → VaultProvider
       ├─ useWallet → Freighter adapter (src/lib/stellar/wallet.ts)
       └─ useVault → VaultRepository (SorobanVaultRepository | LocalVaultRepository)
                      ├─ reads: src/lib/stellar/contract.ts (SDK read client + domain mapping)
                      └─ writes: HeirVaultClient methods via src/lib/sdk/heirvault.ts
```

- **Configuration:** `src/lib/stellar/network.ts` and `src/lib/stellar/config.ts` derive network, contract and asset settings from `NEXT_PUBLIC_*`. Invalid contract ids/decimal values are surfaced by `getContractConfigProblems`.
- **Official SDK boundary:** `src/lib/sdk/heirvault.ts` is the single adapter that constructs `HeirVaultClient` from environment config and wallet signing callback. Write flows call SDK methods and map SDK phases onto the UI `TransactionState` vocabulary.
- **Domain layer:** `src/lib/vault/` contains pure calculations, validation, StrKey helpers, repository persistence and deterministic development fixtures. UI eligibility is presentation-only; the contract is authoritative.
- **Repository:** With a configured contract, `SorobanVaultRepository` reads on-chain vaults by owner and merges a local overlay for non-contract metadata (name, description, labels, submitted transaction history) and undeployed drafts. Without a contract, `LocalVaultRepository` uses local storage/in-memory fixtures. Vaults loaded explicitly by id for shared guardian/beneficiary links are preserved across owner-list refreshes (`src/hooks/vaultCache.ts`) so concurrent empty owner lists do not unmount interactive panels.
- **Honest transaction pipeline:** `useVault` preflights contract configuration, wallet presence and network match, then runs the SDK simulate → sign → submit → confirm pipeline. Only `success` phase includes a confirmed hash; rejected and failed actions do not mutate vault records.

## Routes

| Route | Component file | Purpose |
|---|---|---|
| `/` | `src/app/page.tsx` | Landing: lifecycle, roles, security, FAQ preview, environment status |
| `/how-it-works` | `src/app/how-it-works/page.tsx` | Lifecycle and role explanations |
| `/security` | `src/app/security/page.tsx` | Security practices and reporting |
| `/faq` | `src/app/faq/page.tsx` | FAQ |
| `/docs` | `src/app/docs/page.tsx` | Setup and environment reference |
| `/privacy` | `src/app/privacy/page.tsx` | Privacy disclosure |
| `/terms` | `src/app/terms/page.tsx` | Terms/risk disclosure |
| `/dashboard` | `src/app/dashboard/page.tsx` | Owner vaults, stats, recent activity, beneficiary assignments |
| `/vault/new` | `src/app/vault/new/page.tsx` | Wizard and deployment |
| `/vault/[id]` | `src/app/vault/[id]/page.tsx` | Owner/guardian/public vault operations |
| `/beneficiaries` | `src/app/beneficiaries/page.tsx` | On-chain beneficiary management |
| `/inherit/[id]` | `src/app/inherit/[id]/page.tsx` | Beneficiary claim page |
| `/verify` | `src/app/verify/page.tsx` | Lookup form |
| `/verify/[id]` | `src/app/verify/[id]/page.tsx` | Public read-only vault state |
| error/loading/not-found | `src/app/error.tsx`, `loading.tsx`, `not-found.tsx` | Route states |

## Components

### Layout and UI primitives
- `layout/SiteHeader.tsx`, `SiteFooter.tsx`, `StatusBanners.tsx`
- `ui/`: `AddressDisplay`, `Alert`, `Badge`, `Button`, `Card`, `ConfirmDialog`, `CopyButton`, `Dialog`, `EmptyState`, `Field` (`InputField`, `TextareaField`, `SelectField`), `PageHeader`, `ProgressBar`, `Skeleton`, `Spinner`, `Stat`, `Stepper`, `Table`, `TxStatus`

### Wallet
- `wallet/ConnectWalletButton.tsx`, `WalletGate.tsx`, `WalletModal.tsx`, `WalletIndicator.tsx`, `NetworkBadge.tsx`
- `WalletIndicator` exposes copy address, explorer link, refresh session, disconnect; wrong network shows alert with re-check action.

### Vault
- `vault/VaultCard.tsx`, `VaultList.tsx`, `VaultFilters.tsx`, `VaultStatusBadge.tsx`
- `vault/VaultOverview.tsx`, `ActivationConditionsPanel.tsx`
- `vault/CheckInPanel.tsx`, `DepositForm.tsx`, `WithdrawPanel.tsx`, `VaultActionsPanel.tsx`
- `vault/TransactionHistoryTable.tsx`
- `vault/wizard/`: `VaultWizard`, `StepInfo`, `StepAsset`, `StepBeneficiaries`, `StepDistribution`, `StepGuardians`, `StepActivation`, `StepReview`, `StepConfirm`, `steps.ts`

### Beneficiaries, guardians, claims, dashboard
- `beneficiaries/`: `BeneficiaryForm`, `BeneficiaryList`, `AllocationBar`, `AllocationEditor`, `BeneficiaryManager`
- `guardians/`: `GuardianForm`, `GuardianList`, `GuardianApprovalPanel`
- `claims/`: `ClaimPanel`, `ClaimEligibilityNotice`, `ClaimStatusBadge`
- `dashboard/`: `DashboardStats`, `RecentActivity`

## Hooks

| Hook | Responsibility |
|---|---|
| `useWallet` | Adapter discovery, connection, local adapter preference, network comparison, refresh, sign callback |
| `useVault` | Repository state, drafts, deployment sequence, SDK-backed writes, transaction state |
| `useVaultById` | Read one vault via repository when not cached |
| `useBeneficiaries` | Wizard beneficiary list, validation, allocation editing/auto-balance |
| `useBeneficiaryVaults` | SDK beneficiary index lookup for dashboard assignments |
| `useCountdown` | Deterministic countdown timer for check-in deadlines |

## lib modules

| Module | Responsibility |
|---|---|
| `lib/sdk/heirvault.ts` | Official SDK client factory and re-exported SDK helpers/errors |
| `lib/stellar/network.ts` | Network defaults, labels, passphrases, RPC/Horizon/explorer URLs |
| `lib/stellar/config.ts` | Contract/asset config validation and lookup |
| `lib/stellar/contract.ts` | SDK read helpers, ABI decoding, domain vault mapping, activation mode mapping |
| `lib/stellar/client.ts` | Low-level RPC/Horizon client helpers |
| `lib/stellar/wallet.ts` | Freighter adapter wrapper and wallet error types |
| `lib/stellar/explorer.ts` | Explorer URLs for tx/account/contract |
| `lib/stellar/transactions.ts` | UI transaction phase/state types |
| `lib/vault/types.ts` | Domain types and display metadata |
| `lib/vault/calculations.ts` | Amount conversions, allocation math, lifecycle/claim derivation |
| `lib/vault/validation.ts` | Field, step and full-draft validation plus amount validation |
| `lib/vault/repository.ts` | Local/Soroban repository implementations and draft creation |
| `lib/vault/strkey.ts` | Stellar account/contract/seed key format validation |
| `lib/vault/mock-data.ts`, `test-factories.ts` | Deterministic fixtures (no secret keys) |

## Data flow for writes

1. UI component collects input and calls a `useVault` action.
2. `preflight` checks contract configuration, numeric on-chain vault id, wallet address and network match.
3. `runSdk` constructs a configured `HeirVaultClient` with the wallet signer and forwards SDK phases to `TxStatus`.
4. On success, the local vault overlay records the confirmed hash/ledger, refreshes from chain, and updates React state.
5. On rejection/failure/timeout, the returned state is terminal and non-success; no local vault mutation is recorded.

## Deployment sequence

`deployVault` sequentially calls `createVault` (returning the numeric vault id), persists the deployed vault under that id, then calls `addBeneficiary` for each beneficiary, `addGuardian` for each guardian, `setGuardianThreshold` when guardians exist, and `deposit` when the initial amount is nonzero. Each step is independently confirmed and persisted; a failure includes the created vault id and the confirmed transaction hash in the error message. The creation transaction hash is preserved in history even if a later step fails.

## Known architectural constraints

- Guardians are not indexed by address on-chain; guardian discovery requires the vault link.
- Deployment is sequential multi-transaction; partial follow-up setup is reported honestly but automatic resume is not yet automated in the UI (the created vault remains available under its on-chain id).
- Transaction history stored outside the contract is local-only and may be lost when browser storage is cleared.
- Beneficiary labels/relationships are local overlay data; only addresses and allocations are on-chain.
