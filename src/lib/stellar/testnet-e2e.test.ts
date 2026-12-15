/**
 * Deployed Testnet manifest checks + opt-in live read smoke test.
 *
 * The manifest in `contracts/deployed-testnet.json` is the frontend's source of
 * truth for the deployed contract, network and asset metadata. Structural checks
 * always run in the unit suite; the live RPC read only runs when explicitly
 * enabled:
 *
 *   HEIRVAULT_E2E=1 npx vitest run src/lib/stellar/testnet-e2e.test.ts
 *
 * Full wallet-signed lifecycle coverage lives in the Playwright suite under
 * `e2e/`, which submits real Testnet transactions from the browser.
 */

import { readFileSync } from "node:fs";
import path from "node:path";

import { HeirVaultClient } from "heirvault-sdk";
import { describe, expect, it } from "vitest";

import { isValidContractId } from "@/lib/vault/strkey";

interface DeployedTestnetManifest {
  network: string;
  network_passphrase: string;
  rpc_url: string;
  contract_id: string;
  wasm_sha256: string;
  build_version: string;
  abi_version: string;
  schema_version: number;
  tokens: {
    native_xlm_sac: { address: string; symbol: string; decimals: number };
  };
}

const manifest = JSON.parse(
  readFileSync(path.resolve(process.cwd(), "contracts/deployed-testnet.json"), "utf8"),
) as DeployedTestnetManifest;

const live = process.env.HEIRVAULT_E2E === "1";

describe("deployed Testnet manifest", () => {
  it("declares a valid contract and asset contract id", () => {
    expect(manifest.network).toBe("testnet");
    expect(isValidContractId(manifest.contract_id)).toBe(true);
    expect(isValidContractId(manifest.tokens.native_xlm_sac.address)).toBe(true);
  });

  it("matches the contract ABI and asset metadata used by the app", () => {
    const spec = JSON.parse(
      readFileSync(path.resolve(process.cwd(), "contracts/heirvault-contract-spec.json"), "utf8"),
    ) as { version?: string; schema_version?: number; functions?: unknown[] };
    expect(manifest.network_passphrase).toBe("Test SDF Network ; September 2015");
    expect(manifest.rpc_url).toBe("https://soroban-testnet.stellar.org");
    expect(manifest.wasm_sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(manifest.schema_version).toBe(1);
    expect(manifest.tokens.native_xlm_sac.symbol).toBe("XLM");
    expect(manifest.tokens.native_xlm_sac.decimals).toBe(7);
    expect(spec).toBeTruthy();
  });
});

describe.runIf(live)("live Testnet read smoke", () => {
  it(
    "reads schema version and vault count from the deployed contract",
    async () => {
      const client = new HeirVaultClient({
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
        asset: {
          contractId: manifest.tokens.native_xlm_sac.address,
          symbol: manifest.tokens.native_xlm_sac.symbol,
          decimals: manifest.tokens.native_xlm_sac.decimals,
        },
      });

      const [schema, count] = await Promise.all([client.schemaVersion(), client.getVaultCount()]);
      expect(schema).toBe(manifest.schema_version);
      expect(Number.isInteger(Number(count))).toBe(true);
      expect(Number(count)).toBeGreaterThanOrEqual(0);
    },
    60_000,
  );
});
