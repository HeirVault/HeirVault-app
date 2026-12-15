import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";

import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { Keypair, TransactionBuilder } from "@stellar/stellar-sdk";

export interface TestnetManifest {
  contract_id: string;
  network_passphrase: string;
  rpc_url: string;
  wasm_sha256: string;
  build_version: string;
  abi_version: string;
  tokens: { native_xlm_sac: { address: string; decimals: number; symbol: string } };
}

export const manifest = JSON.parse(
  readFileSync(path.resolve(process.cwd(), "contracts/deployed-testnet.json"), "utf8"),
) as TestnetManifest;

export const EVIDENCE_PATH = path.resolve(process.cwd(), "docs/frontend-e2e-evidence.json");

export const FRIENDBOT_URL = "https://friendbot.stellar.org";
export const HORIZON_URL = "https://horizon-testnet.stellar.org";

export type RoleName = "owner" | "heir_a" | "heir_b" | "guardian_1" | "guardian_2" | "keeper";

export interface SignedTxEvent {
  role: RoleName;
  tx_hash: string;
  method: string;
  role_address: string;
}

export interface Evidence {
  suite: "heirvault-app/playwright-e2e";
  recorded_at: string;
  network: "testnet";
  rpc_url: string;
  contract_id: string;
  contract_wasm_sha256: string;
  contract_build_version: string;
  contract_abi_version: string;
  asset_contract_id: string;
  roles: Record<string, string>;
  vault_id: string | null;
  wallet_transactions: SignedTxEvent[];
  checks: { name: string; expected: unknown; actual: unknown; passed: boolean }[];
  failed_scenarios: { name: string; expected: string; observed: string }[];
  final_state: Record<string, unknown>;
  summary: Record<string, unknown>;
}

export function createEvidence(): Evidence {
  return {
    suite: "heirvault-app/playwright-e2e",
    recorded_at: new Date().toISOString(),
    network: "testnet",
    rpc_url: manifest.rpc_url,
    contract_id: manifest.contract_id,
    contract_wasm_sha256: manifest.wasm_sha256,
    contract_build_version: manifest.build_version,
    contract_abi_version: manifest.abi_version,
    asset_contract_id: manifest.tokens.native_xlm_sac.address,
    roles: {},
    vault_id: null,
    wallet_transactions: [],
    checks: [],
    failed_scenarios: [],
    final_state: {},
    summary: {},
  };
}

export function recordCheck(evidence: Evidence, name: string, actual: unknown, expected: unknown): void {
  evidence.checks.push({ name, expected, actual, passed: actual === expected });
}

export function writeEvidence(evidence: Evidence): void {
  evidence.recorded_at = new Date().toISOString();
  evidence.summary = {
    wallet_transactions_signed: evidence.wallet_transactions.length,
    checks_passed: evidence.checks.filter((check) => check.passed).length,
    checks_total: evidence.checks.length,
    failed_scenarios_recorded: evidence.failed_scenarios.length,
    failed_checks: evidence.checks.filter((check) => !check.passed),
  };
  mkdirSync(path.dirname(EVIDENCE_PATH), { recursive: true });
  writeFileSync(EVIDENCE_PATH, `${JSON.stringify(evidence, null, 2)}\n`);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function accountExists(address: string): Promise<boolean> {
  const response = await fetch(`${HORIZON_URL}/accounts/${address}`);
  return response.ok;
}

export async function ensureFunded(address: string): Promise<void> {
  if (await accountExists(address)) return;
  let lastError: unknown;
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    try {
      const response = await fetch(`${FRIENDBOT_URL}/?addr=${encodeURIComponent(address)}`);
      if (response.ok) return;
      const body = await response.text();
      if (await accountExists(address)) return;
      lastError = new Error(`Friendbot ${response.status}: ${body.slice(0, 200)}`);
    } catch (error) {
      lastError = error;
      if (await accountExists(address)) return;
    }
    await sleep(1000 * attempt);
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

interface FreighterShimConfig {
  address: string;
  network: string;
  networkPassphrase: string;
  rpcUrl: string;
}

/**
 * Protocol-level Freighter shim. It only exchanges public information with the
 * page; the signing request is forwarded to Node over Playwright's exposed
 * binding where the ephemeral keypair lives.
 */
function installShim(config: FreighterShimConfig): void {
  window.addEventListener("message", async (event: MessageEvent) => {
    if (event.source !== window) return;
    const data = event.data as
      | { source?: string; messageId?: number; type?: string; transactionXdr?: string; networkPassphrase?: string }
      | undefined;
    if (!data || data.source !== "FREIGHTER_EXTERNAL_MSG_REQUEST") return;

    const respond = (payload: Record<string, unknown>) => {
      window.postMessage(
        {
          source: "FREIGHTER_EXTERNAL_MSG_RESPONSE",
          // The Freighter API reads this exact (misspelled) field.
          messagedId: data.messageId,
          ...payload,
        },
        window.location.origin,
      );
    };

    switch (data.type) {
      case "REQUEST_CONNECTION_STATUS":
        respond({ isConnected: true });
        break;
      case "REQUEST_ALLOWED_STATUS":
        respond({ isAllowed: true });
        break;
      case "REQUEST_ACCESS":
        respond({ publicKey: config.address });
        break;
      case "REQUEST_PUBLIC_KEY":
        respond({ publicKey: config.address });
        break;
      case "REQUEST_NETWORK_DETAILS":
        respond({
          networkDetails: {
            network: config.network,
            networkName: config.network,
            networkUrl: config.rpcUrl,
            networkPassphrase: config.networkPassphrase,
            sorobanRpcUrl: config.rpcUrl,
          },
        });
        break;
      case "SUBMIT_TRANSACTION": {
        if (window.localStorage.getItem("hv.e2e.rejectNextSign") === "1") {
          window.localStorage.removeItem("hv.e2e.rejectNextSign");
          respond({ apiError: { code: -1, message: "User declined the signature request." } });
          break;
        }
        try {
          const signer = (window as unknown as {
            __hvWalletSign: (xdr: string, passphrase: string) => Promise<string>;
          }).__hvWalletSign;
          const signed = await signer(String(data.transactionXdr), String(data.networkPassphrase ?? config.networkPassphrase));
          respond({ signedTransaction: signed, signerAddress: config.address });
        } catch (error) {
          respond({
            apiError: {
              code: -1,
              message: error instanceof Error ? error.message : String(error),
            },
          });
        }
        break;
      }
      default:
        respond({ apiError: { code: -1, message: `Unsupported shim request: ${String(data.type)}` } });
    }
  });
}

export interface Actor {
  role: RoleName;
  keypair: Keypair;
  context: BrowserContext;
  page: Page;
  errors: string[];
}

export async function openActor(
  browser: Browser,
  role: RoleName,
  keypair: Keypair,
  evidence: Evidence,
  options: { networkPassphrase?: string; network?: string } = {},
): Promise<Actor> {
  const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.exposeFunction(
    "__hvWalletSign",
    async (envelopeXdr: string, networkPassphrase: string): Promise<string> => {
      if (networkPassphrase !== manifest.network_passphrase) {
        throw new Error(`Wallet network mismatch: expected ${manifest.network_passphrase}`);
      }
      // Ensure the signature is requested by the actor's own transaction source.
      const tx = TransactionBuilder.fromXDR(envelopeXdr, manifest.network_passphrase);
      const operation = tx.operations[0];
      let method: string = operation?.type ?? "unknown";
      if (operation && operation.type === "invokeHostFunction") {
        try {
          method = operation.func.invokeContract().functionName().toString();
        } catch {
          method = "invokeHostFunction";
        }
      }
      const txHash = tx.hash().toString("hex");
      tx.sign(keypair);
      evidence.wallet_transactions.push({
        role,
        tx_hash: txHash,
        method,
        role_address: keypair.publicKey(),
      });
      return tx.toXDR();
    },
  );

  await page.addInitScript(installShim, {
    address: keypair.publicKey(),
    network: options.network ?? "TESTNET",
    networkPassphrase: options.networkPassphrase ?? manifest.network_passphrase,
    rpcUrl: manifest.rpc_url,
  });

  return { role, keypair, context, page, errors };
}

export async function connectWallet(page: Page): Promise<void> {
  const header = page.locator("header");
  const connectedIndicator = header.locator('button[aria-haspopup="dialog"]');
  if ((await connectedIndicator.count()) > 0 && (await connectedIndicator.first().isVisible())) return;

  const connectButton = header.getByRole("button", { name: "Connect wallet" }).first();
  await connectButton.waitFor({ state: "visible" });
  await connectButton.click();
  const dialog = page.getByRole("dialog");
  await dialog.waitFor({ state: "visible" });
  await dialog.getByRole("button", { name: "Connect", exact: true }).click();
  await connectedIndicator.first().waitFor({ state: "visible", timeout: 15_000 });
}

export async function waitForNewWalletTx(
  evidence: Evidence,
  role: RoleName,
  beforeCount: number,
  method?: string,
): Promise<SignedTxEvent> {
  await expect
    .poll(
      () =>
        evidence.wallet_transactions.filter(
          (entry) => entry.role === role && (method ? entry.method === method : true),
        ).length,
      { timeout: 30_000 },
    )
    .toBeGreaterThan(beforeCount);
  const matches = evidence.wallet_transactions.filter(
    (entry) => entry.role === role && (method ? entry.method === method : true),
  );
  return matches[matches.length - 1];
}

export function walletTxCount(evidence: Evidence, role: RoleName, method?: string): number {
  return evidence.wallet_transactions.filter(
    (entry) => entry.role === role && (method ? entry.method === method : true),
  ).length;
}
