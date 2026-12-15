import { readFileSync } from "node:fs";
import path from "node:path";

import { defineConfig, devices } from "@playwright/test";

interface TestnetManifest {
  contract_id: string;
  network_passphrase: string;
  rpc_url: string;
  tokens: { native_xlm_sac: { address: string; decimals: number } };
}

const manifest = JSON.parse(
  readFileSync(path.resolve(process.cwd(), "contracts/deployed-testnet.json"), "utf8"),
) as TestnetManifest;

const PORT = Number(process.env.HEIRVAULT_E2E_PORT ?? 3105);
const BASE_URL = process.env.HEIRVAULT_E2E_BASE_URL ?? `http://127.0.0.1:${PORT}`;

/**
 * Real-browser end-to-end tests run against the verified Testnet deployment
 * listed in `contracts/deployed-testnet.json`. They use a protocol-level
 * Freighter shim (see `e2e/support.ts`) so signatures are produced by
 * independent ephemeral keypairs without exposing any secret to the page.
 */
export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: false,
  workers: 1,
  timeout: 480_000,
  expect: { timeout: 20_000 },
  reporter: [
    ["list"],
    ["json", { outputFile: "docs/frontend-playwright-results.json" }],
  ],
  use: {
    baseURL: BASE_URL,
    actionTimeout: 30_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
    ...devices["Desktop Chrome"],
  },
  webServer: process.env.HEIRVAULT_E2E_BASE_URL
    ? undefined
    : {
        command: `npm run build && npm run start -- --port ${PORT}`,
        url: BASE_URL,
        reuseExistingServer: false,
        timeout: 180_000,
        env: {
          NEXT_PUBLIC_STELLAR_NETWORK: "testnet",
          NEXT_PUBLIC_STELLAR_RPC_URL: manifest.rpc_url,
          NEXT_PUBLIC_HEIRVAULT_CONTRACT_ID: manifest.contract_id,
          NEXT_PUBLIC_USDC_CONTRACT_ID: manifest.tokens.native_xlm_sac.address,
          NEXT_PUBLIC_USDC_SYMBOL: "XLM",
          NEXT_PUBLIC_USDC_DECIMALS: String(manifest.tokens.native_xlm_sac.decimals),
          NEXT_PUBLIC_EXPLORER_BASE_URL: "https://stellar.expert/explorer/testnet",
          NEXT_PUBLIC_ENABLE_DEV_FIXTURES: "false",
        },
      },
});
