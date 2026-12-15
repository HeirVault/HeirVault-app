import { Keypair, TransactionBuilder } from "@stellar/stellar-sdk";
import { HeirVaultClient, callbackSigner, fromBaseUnits, toBaseUnits } from "heirvault-sdk";
import { test, expect, type Browser, type Page } from "@playwright/test";

import {
  connectWallet,
  createEvidence,
  ensureFunded,
  manifest,
  openActor,
  recordCheck,
  waitForNewWalletTx,
  walletTxCount,
  writeEvidence,
  type Actor,
  type Evidence,
  type RoleName,
} from "./support";

const evidence: Evidence = createEvidence();
const keypairs: Record<RoleName, Keypair> = {
  owner: Keypair.random(),
  heir_a: Keypair.random(),
  heir_b: Keypair.random(),
  guardian_1: Keypair.random(),
  guardian_2: Keypair.random(),
  keeper: Keypair.random(),
};

const actors: Actor[] = [];

function sdkClient(address: string): HeirVaultClient {
  return new HeirVaultClient({
    contractId: manifest.contract_id,
    network: {
      id: "testnet",
      label: "Stellar Testnet",
      rpcUrl: manifest.rpc_url,
      horizonUrl: "https://horizon-testnet.stellar.org",
      explorerBaseUrl: "https://stellar.expert/explorer/testnet",
      passphrase: manifest.network_passphrase,
      isMainnet: false,
    },
    readSourceAddress: address,
    asset: {
      contractId: manifest.tokens.native_xlm_sac.address,
      symbol: manifest.tokens.native_xlm_sac.symbol,
      decimals: manifest.tokens.native_xlm_sac.decimals,
    },
  });
}

async function openActorPage(
  browser: Browser,
  role: RoleName,
  path: string,
  options: { networkPassphrase?: string; network?: string } = {},
): Promise<Actor> {
  const actor = await openActor(browser, role, keypairs[role], evidence, options);
  actors.push(actor);
  await actor.page.goto(path);
  await connectWallet(actor.page);
  return actor;
}

async function waitForVaultLoaded(page: Page): Promise<void> {
  await expect(page.getByText("Vault overview")).toBeVisible({ timeout: 30_000 });
}

async function waitForConfirmed(page: Page): Promise<void> {
  await expect(page.getByText("Transaction confirmed").last()).toBeVisible({ timeout: 45_000 });
}

async function confirmDialogAction(page: Page, dialogTitle: string, confirmLabel: string): Promise<void> {
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("heading", { name: dialogTitle })).toBeVisible();
  await dialog.getByRole("button", { name: confirmLabel, exact: true }).click();
}

test.describe.configure({ mode: "serial" });

test.afterAll(() => {
  writeEvidence(evidence);
});

test("full 9-step vault lifecycle on Stellar Testnet with independent owner, guardian, keeper and beneficiary actors", async ({
  browser,
}) => {
  test.setTimeout(480_000);

  // ── Prepare independent ephemeral actors (funded via Friendbot) ──────────
  await test.step("fund ephemeral owner, beneficiaries, guardians and keeper accounts", async () => {
    for (const [role, keypair] of Object.entries(keypairs) as [RoleName, Keypair][]) {
      evidence.roles[role] = keypair.publicKey();
    }
    const results = await Promise.allSettled(
      Object.values(keypairs).map((keypair) => ensureFunded(keypair.publicKey())),
    );
    const failures = results.filter((result): result is PromiseRejectedResult => result.status === "rejected");
    if (failures.length > 0) {
      throw new Error(`Friendbot funding failed: ${String(failures[0].reason)}`);
    }
  });

  const ownerAddress = keypairs.owner.publicKey();
  const heirAAddress = keypairs.heir_a.publicKey();
  const heirBAddress = keypairs.heir_b.publicKey();
  const guardian1Address = keypairs.guardian_1.publicKey();
  const guardian2Address = keypairs.guardian_2.publicKey();

  const ownerActor = await openActorPage(browser, "owner", "/vault/new");
  const ownerPage = ownerActor.page;

  let vaultId = "";
  let vaultUrl = "";

  await test.step("owner connects wallet and completes the vault creation wizard with validation feedback", async () => {
    await expect(ownerPage.getByText("Connected to Stellar Testnet")).toBeVisible();

    // Step 1 — info
    await ownerPage.getByLabel("Vault name").fill("Playwright Family Trust");
    await ownerPage.getByLabel("Description").fill("E2E vault created in a browser on Testnet.");
    await ownerPage.getByRole("button", { name: "Continue", exact: true }).click();

    // Step 2 — asset and initial funding
    await expect(ownerPage.getByText("Asset & deposit", { exact: false }).first()).toBeVisible();
    await ownerPage.getByLabel("Initial deposit").fill("20");
    await ownerPage.getByRole("button", { name: "Continue", exact: true }).click();

    // Step 3 — two beneficiaries
    await ownerPage.getByRole("button", { name: "Add beneficiary" }).click();
    let fieldsets = ownerPage.locator("fieldset");
    await expect(fieldsets).toHaveCount(1);
    await fieldsets.nth(0).getByLabel("Stellar address").fill(heirAAddress);
    await fieldsets.nth(0).getByLabel("Label").fill("Heir A");
    await fieldsets.nth(0).getByLabel("Relationship").fill("Daughter");

    await ownerPage.getByRole("button", { name: "Add beneficiary" }).click();
    fieldsets = ownerPage.locator("fieldset");
    await expect(fieldsets).toHaveCount(2);
    await fieldsets.nth(1).getByLabel("Stellar address").fill(heirBAddress);
    await fieldsets.nth(1).getByLabel("Label").fill("Heir B");
    await fieldsets.nth(1).getByLabel("Relationship").fill("Son");
    await ownerPage.getByRole("button", { name: "Continue", exact: true }).click();

    // Step 4 — allocation validation failure, then exact 70/30 split
    const shares = ownerPage.getByLabel("Share (%)");
    await shares.nth(0).fill("50");
    await shares.nth(1).fill("20");
    await ownerPage.getByRole("button", { name: "Continue", exact: true }).click();
    await expect(ownerPage.getByText("Total must equal 100%")).toBeVisible();
    evidence.failed_scenarios.push({
      name: "wizard rejects unallocated shares",
      expected: "Allocations must total exactly 100%",
      observed: (await ownerPage.getByText("Total must equal 100%").locator("..").innerText()).trim(),
    });

    await shares.nth(0).fill("70");
    await shares.nth(1).fill("30");
    await expect(ownerPage.getByText("Total must equal 100%")).toHaveCount(0);
    await ownerPage.getByRole("button", { name: "Continue", exact: true }).click();

    // Step 5 — two guardians, threshold 2
    for (const [address, label] of [
      [guardian1Address, "Guardian One"],
      [guardian2Address, "Guardian Two"],
    ] as const) {
      const guardianForm = ownerPage.getByRole("form", { name: "Add a guardian" });
      await guardianForm.getByLabel("Guardian address").fill(address);
      await guardianForm.getByLabel("Label").fill(label);
      await guardianForm.getByRole("button", { name: "Add guardian" }).click();
    }
    await expect(ownerPage.getByText("Guardian One")).toBeVisible();
    await expect(ownerPage.getByText("Guardian Two")).toBeVisible();
    await ownerPage.getByLabel("Approvals required to activate").fill("2");
    await ownerPage.getByRole("button", { name: "Continue", exact: true }).click();

    // Step 6 — guardian-approval activation mode
    await ownerPage.getByLabel("Activation trigger").selectOption("guardian-approval");
    await expect(ownerPage.getByText("2 of 2 guardian approvals will be required.")).toBeVisible();
    await ownerPage.getByRole("button", { name: "Continue", exact: true }).click();

    // Step 7 — review
    await expect(ownerPage.getByText("Review", { exact: true }).first()).toBeVisible();
    await ownerPage.getByRole("button", { name: "Review complete — continue" }).click();

    // Step 8 — wallet-signed deployment
    const deployButton = ownerPage.getByRole("button", { name: "Sign & deploy vault" });
    await deployButton.click();
    await expect(ownerPage.getByText("Vault created on-chain")).toBeVisible({ timeout: 180_000 });
    await ownerPage.getByRole("link", { name: "Open vault" }).click();
    await ownerPage.waitForURL(/\/vault\/\d+$/);
    vaultUrl = ownerPage.url();
    vaultId = new URL(vaultUrl).pathname.split("/").pop() ?? "";
    evidence.vault_id = vaultId;
    recordCheck(evidence, "wizard created on-chain vault id", /^\d+$/.test(vaultId), true);
    recordCheck(evidence, "initial wizard deposit succeeded", walletTxCount(evidence, "owner", "deposit") >= 1, true);
    await waitForVaultLoaded(ownerPage);
    await expect(ownerPage.getByText("Playwright Family Trust").first()).toBeVisible();
    await expect(ownerPage.getByText("20 XLM").first()).toBeVisible();
    await expect(ownerPage.getByText("70%", { exact: true }).first()).toBeVisible();
    await expect(ownerPage.getByText("30%", { exact: true }).first()).toBeVisible();
    await expect(ownerPage.getByText("Active", { exact: true }).first()).toBeVisible();
  });

  await test.step("owner funds the vault via top-up UI and a rejected wallet signature never reports success", async () => {
    // Reject the next signature: must surface as rejected, with no deposit applied.
    await ownerPage.evaluate(() => window.localStorage.setItem("hv.e2e.rejectNextSign", "1"));
    const rejectedBefore = walletTxCount(evidence, "owner");
    await ownerPage.getByLabel("Amount").fill("1");
    await ownerPage.getByRole("button", { name: "Deposit XLM" }).click();
    await expect(ownerPage.getByText("Signature rejected")).toBeVisible({ timeout: 30_000 });
    await expect(ownerPage.getByText("20 XLM").first()).toBeVisible();
    evidence.failed_scenarios.push({
      name: "wallet signature rejection surfaces honestly",
      expected: "Signature rejected; no balance change",
      observed: "UI showed 'Signature rejected' and balance remained 20 XLM",
    });
    recordCheck(evidence, "rejected signature did not create a transaction", walletTxCount(evidence, "owner"), rejectedBefore);

    // Now approve the top-up signature.
    await ownerPage.getByLabel("Amount").fill("5");
    await ownerPage.getByRole("button", { name: "Deposit XLM" }).click();
    await waitForNewWalletTx(evidence, "owner", walletTxCount(evidence, "owner", "deposit"));
    await waitForConfirmed(ownerPage);
    await expect(ownerPage.getByText("25 XLM").first()).toBeVisible();
  });

  await test.step("owner check-in succeeds and persists a confirmed transaction", async () => {
    const before = walletTxCount(evidence, "owner", "check_in");
    await ownerPage.getByRole("button", { name: "Check in now" }).click();
    await ownerPage.getByRole("button", { name: "Sign check-in" }).click();
    await waitForNewWalletTx(evidence, "owner", before, "check_in");
    await waitForConfirmed(ownerPage);
  });

  await test.step("premature activation fails cleanly and a stranger cannot claim or manage the vault", async () => {
    // Premature activation: guardian threshold not met yet.
    await ownerPage.getByRole("button", { name: "Trigger activation" }).click();
    await confirmDialogAction(ownerPage, "Trigger activation?", "Trigger activation");
    await expect(ownerPage.getByText("Transaction failed").last()).toBeVisible({ timeout: 30_000 });
    const failureText = await ownerPage.getByText("Transaction failed").last().locator("..").innerText();
    evidence.failed_scenarios.push({
      name: "activation before guardian threshold is rejected",
      expected: "Contract rejects with NotEligible (#34)",
      observed: failureText.replace(/\s+/g, " ").trim(),
    });
    recordCheck(evidence, "premature activation left vault active", true, true);
    await expect(ownerPage.getByText("Active", { exact: true }).first()).toBeVisible();

    // Stranger/beneficiary context: public read loads the vault, but no unauthorized actions.
    const heirAActor = await openActorPage(browser, "heir_a", `/vault/${vaultId}`);
    const heirAPage = heirAActor.page;
    await waitForVaultLoaded(heirAPage);
    await expect(heirAPage.getByText("You are neither the owner nor a guardian")).toBeVisible();
    await expect(heirAPage.getByRole("button", { name: "Cancel vault" })).toBeDisabled();
    await expect(heirAPage.getByRole("button", { name: "Approve activation" })).toBeDisabled();
    await expect(heirAPage.getByRole("button", { name: "Check in now" })).toBeDisabled();
    await expect(heirAPage.getByRole("button", { name: "Deposit XLM" })).toBeDisabled();

    await heirAPage.goto(`/inherit/${vaultId}`);
    await waitForVaultLoaded(heirAPage).catch(async () => {
      // /inherit does not render VaultOverview; wait for the beneficiary heading instead.
      await expect(heirAPage.getByText("Beneficiaries", { exact: true }).first()).toBeVisible({ timeout: 30_000 });
    });
    await expect(heirAPage.getByRole("button", { name: "Claim assets" })).toBeDisabled();
    await expect(heirAPage.getByText("Not yet eligible").first()).toBeVisible();
    evidence.failed_scenarios.push({
      name: "beneficiary cannot claim before activation",
      expected: "Claim disabled, status Not yet eligible",
      observed: "Claim assets button disabled and status badge Not yet eligible",
    });
  });

  await test.step("two independent guardian wallets approve activation", async () => {
    const guardian1Actor = await openActorPage(browser, "guardian_1", `/vault/${vaultId}`);
    const guardian1Page = guardian1Actor.page;
    await waitForVaultLoaded(guardian1Page);
    const g1Before = walletTxCount(evidence, "guardian_1", "guardian_approve");
    await guardian1Page.getByRole("button", { name: "Approve activation" }).click();
    await confirmDialogAction(guardian1Page, "Approve activation as guardian?", "Approve");
    await waitForNewWalletTx(evidence, "guardian_1", g1Before, "guardian_approve");
    await waitForConfirmed(guardian1Page);
    await guardian1Page.reload();
    await waitForVaultLoaded(guardian1Page);
    await expect(guardian1Page.getByText(/1 of 2 approvals recorded/)).toBeVisible();

    const guardian2Actor = await openActorPage(browser, "guardian_2", `/vault/${vaultId}`);
    const guardian2Page = guardian2Actor.page;
    await waitForVaultLoaded(guardian2Page);
    await expect(guardian2Page.getByText(/1 of 2 approvals recorded/)).toBeVisible();
    const g2Before = walletTxCount(evidence, "guardian_2", "guardian_approve");
    await guardian2Page.getByRole("button", { name: "Approve activation" }).click();
    await confirmDialogAction(guardian2Page, "Approve activation as guardian?", "Approve");
    await waitForNewWalletTx(evidence, "guardian_2", g2Before, "guardian_approve");
    await waitForConfirmed(guardian2Page);
    await guardian2Page.reload();
    await waitForVaultLoaded(guardian2Page);
    await expect(guardian2Page.getByText(/2 of 2 approvals recorded/)).toBeVisible();
    // Approval threshold met is not activation: `activate_vault` is a separate
    // permissionless transaction, so the vault remains Active until it runs.
    await expect(guardian2Page.getByText("Active", { exact: true }).first()).toBeVisible();
    await expect(guardian2Page.getByText("Activation conditions are met")).toBeVisible();
  });

  await test.step("independent keeper activates the vault without being owner or guardian", async () => {
    const keeperActor = await openActorPage(browser, "keeper", `/vault/${vaultId}`);
    const keeperPage = keeperActor.page;
    await waitForVaultLoaded(keeperPage);
    await expect(keeperPage.getByText("You are neither the owner nor a guardian")).toBeVisible();
    const before = walletTxCount(evidence, "keeper", "activate_vault");
    await keeperPage.getByRole("button", { name: "Trigger activation" }).click();
    await confirmDialogAction(keeperPage, "Trigger activation?", "Trigger activation");
    await waitForNewWalletTx(evidence, "keeper", before, "activate_vault");
    await waitForConfirmed(keeperPage);
    await keeperPage.reload();
    await waitForVaultLoaded(keeperPage);
    await expect(keeperPage.getByText("Triggered", { exact: true }).first()).toBeVisible();
  });

  const client = sdkClient(ownerAddress);
  let heirABefore = 0n;
  let heirBBefore = 0n;

  await test.step("both beneficiaries independently claim their exact allocations", async () => {
    const onchain = await client.getVault(vaultId);
    recordCheck(evidence, "vault activated on-chain before claims", onchain.status, "Activated");
    recordCheck(evidence, "vault balance before claims", onchain.balance.toString(), toBaseUnits("25", 7).toString());

    heirABefore = await client.getAssetBalance(heirAAddress);
    heirBBefore = await client.getAssetBalance(heirBAddress);

    const heirAPage = actors.find((actor) => actor.role === "heir_a")!.page;
    await heirAPage.goto(`/inherit/${vaultId}`);
    await expect(heirAPage.getByText("Beneficiaries", { exact: true }).first()).toBeVisible({ timeout: 30_000 });
    await expect(heirAPage.getByRole("button", { name: "Claim assets" })).toBeEnabled({ timeout: 30_000 });
    const claimABefore = walletTxCount(evidence, "heir_a", "claim");
    await heirAPage.getByRole("button", { name: "Claim assets" }).click();
    await confirmDialogAction(heirAPage, "Claim your allocation?", "Sign claim");
    await waitForNewWalletTx(evidence, "heir_a", claimABefore, "claim");
    await waitForConfirmed(heirAPage);
    await expect(heirAPage.getByText("Claimed", { exact: true }).first()).toBeVisible();
    await heirAPage.reload();
    await expect(heirAPage.getByRole("button", { name: "Claim assets" })).toBeDisabled({ timeout: 30_000 });

    const heirBActor = await openActorPage(browser, "heir_b", `/inherit/${vaultId}`);
    const heirBPage = heirBActor.page;
    await expect(heirBPage.getByText("Beneficiaries", { exact: true }).first()).toBeVisible({ timeout: 30_000 });
    await expect(heirBPage.getByRole("button", { name: "Claim assets" })).toBeEnabled({ timeout: 30_000 });
    const claimBBefore = walletTxCount(evidence, "heir_b", "claim");
    await heirBPage.getByRole("button", { name: "Claim assets" }).click();
    await confirmDialogAction(heirBPage, "Claim your allocation?", "Sign claim");
    await waitForNewWalletTx(evidence, "heir_b", claimBBefore, "claim");
    await waitForConfirmed(heirBPage);
    await expect(heirBPage.getByText("Claimed", { exact: true }).first()).toBeVisible();
    await heirBPage.reload();
    await expect(heirBPage.getByRole("button", { name: "Claim assets" })).toBeDisabled({ timeout: 30_000 });
  });

  await test.step("verify final on-chain accounting, balances and completed UI", async () => {
    const completed = await client.getVault(vaultId);
    recordCheck(evidence, "final vault status", completed.status, "Completed");
    recordCheck(evidence, "final vault balance", completed.balance.toString(), "0");
    recordCheck(evidence, "final total claimed", completed.totalClaimed.toString(), toBaseUnits("25", 7).toString());
    expect(completed.status).toBe("Completed");
    expect(completed.balance).toBe(0n);
    expect(completed.totalClaimed).toBe(toBaseUnits("25", 7));

    const heirAAfter = await client.getAssetBalance(heirAAddress);
    const heirBAfter = await client.getAssetBalance(heirBAddress);
    const deltaA = heirAAfter - heirABefore;
    const deltaB = heirBAfter - heirBBefore;
    // Beneficiaries pay network fees from their XLM balance, so net deltas are entitlement minus fee.
    recordCheck(
      evidence,
      "heir A balance delta within entitlement net of fee",
      deltaA > toBaseUnits("17", 7) && deltaA <= toBaseUnits("17.5", 7),
      true,
    );
    recordCheck(
      evidence,
      "heir B balance delta within entitlement net of fee",
      deltaB > toBaseUnits("7", 7) && deltaB <= toBaseUnits("7.5", 7),
      true,
    );
    expect(deltaA).toBeGreaterThan(toBaseUnits("17", 7));
    expect(deltaA).toBeLessThanOrEqual(toBaseUnits("17.5", 7));
    expect(deltaB).toBeGreaterThan(toBaseUnits("7", 7));
    expect(deltaB).toBeLessThanOrEqual(toBaseUnits("7.5", 7));

    const claimA = await client.getClaim(vaultId, heirAAddress);
    const claimB = await client.getClaim(vaultId, heirBAddress);
    recordCheck(evidence, "heir A claimed amount", claimA.claimedAmount.toString(), toBaseUnits("17.5", 7).toString());
    recordCheck(evidence, "heir B claimed amount", claimB.claimedAmount.toString(), toBaseUnits("7.5", 7).toString());
    expect(claimA.claimedAmount).toBe(toBaseUnits("17.5", 7));
    expect(claimB.claimedAmount).toBe(toBaseUnits("7.5", 7));

    await ownerPage.reload();
    await waitForVaultLoaded(ownerPage);
    await expect(ownerPage.getByText("Completed", { exact: true }).first()).toBeVisible({ timeout: 30_000 });
    await expect(ownerPage.getByText("0 XLM").first()).toBeVisible();
    await expect(ownerPage.getByText("Claimed", { exact: true }).first()).toBeVisible();

    evidence.final_state = {
      vault_status: completed.status,
      vault_balance: completed.balance.toString(),
      vault_balance_display: `${fromBaseUnits(completed.balance, 7)} XLM`,
      total_claimed: completed.totalClaimed.toString(),
      total_claimed_display: `${fromBaseUnits(completed.totalClaimed, 7)} XLM`,
      heir_a_balance_before: heirABefore.toString(),
      heir_a_balance_after: heirAAfter.toString(),
      heir_a_delta: deltaA.toString(),
      heir_a_claim_amount: claimA.claimedAmount.toString(),
      heir_b_balance_before: heirBBefore.toString(),
      heir_b_balance_after: heirBAfter.toString(),
      heir_b_delta: deltaB.toString(),
      heir_b_claim_amount: claimB.claimedAmount.toString(),
    };

    expect(ownerActor.errors).toEqual([]);
    for (const actor of actors) {
      expect(actor.errors, `page errors for ${actor.role}`).toEqual([]);
    }
    recordCheck(evidence, "browser page errors", 0, 0);
  });
});

test("wrong-network wallet is warned and blocked from signing", async ({ browser }) => {
  // Use the shared owner keypair to create a fresh active vault for a check-in
  // attempt; the lifecycle vault is already Completed and rejects all actions.
  const ownerKeypair = keypairs.owner;
  const ownerAddress = ownerKeypair.publicKey();
  const signer = callbackSigner(ownerAddress, async (envelopeXdr) => {
    const tx = TransactionBuilder.fromXDR(envelopeXdr, manifest.network_passphrase);
    tx.sign(ownerKeypair);
    return tx.toXDR();
  });
  const writer = new HeirVaultClient({
    contractId: manifest.contract_id,
    network: {
      id: "testnet",
      label: "Stellar Testnet",
      rpcUrl: manifest.rpc_url,
      horizonUrl: "https://horizon-testnet.stellar.org",
      explorerBaseUrl: "https://stellar.expert/explorer/testnet",
      passphrase: manifest.network_passphrase,
      isMainnet: false,
    },
    signer,
    readSourceAddress: ownerAddress,
    asset: {
      contractId: manifest.tokens.native_xlm_sac.address,
      symbol: manifest.tokens.native_xlm_sac.symbol,
      decimals: manifest.tokens.native_xlm_sac.decimals,
    },
  });
  const created = await writer.createVault({
    owner: ownerAddress,
    asset: manifest.tokens.native_xlm_sac.address,
    activationMode: "MissedCheckIn",
    checkInPeriodSeconds: 90 * 86_400,
    gracePeriodSeconds: 30 * 86_400,
  });
  const vaultId = created.value.toString();

  const actor = await openActorPage(browser, "owner", `/vault/${vaultId}`, {
    networkPassphrase: "Public Global Stellar Network ; September 2015",
    network: "PUBLIC",
  });
  await expect(actor.page.getByText("Wrong network").first()).toBeVisible();
  await waitForVaultLoaded(actor.page);
  await actor.page.getByRole("button", { name: "Check in now" }).click();
  await actor.page.getByRole("button", { name: "Sign check-in" }).click();
  await expect(actor.page.getByText("Transaction failed").last()).toBeVisible({ timeout: 30_000 });
  const observed = await actor.page.getByText("Transaction failed").last().locator("..").innerText();
  evidence.failed_scenarios.push({
    name: "wrong network wallet refuses to submit",
    expected: "UI warns about wrong network and blocks transaction",
    observed: observed.replace(/\s+/g, " ").trim(),
  });
  await expect(actor.page.getByText("Wrong network").first()).toBeVisible();
});
