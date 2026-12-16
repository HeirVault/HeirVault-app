import Link from "next/link";

import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";

export const metadata = { title: "Documentation — HeirVault" };

const ENV_VARS = [
  ["NEXT_PUBLIC_STELLAR_NETWORK", "testnet or mainnet"],
  ["NEXT_PUBLIC_STELLAR_RPC_URL", "Soroban RPC endpoint"],
  ["NEXT_PUBLIC_HEIRVAULT_CONTRACT_ID", "Deployed HeirVault contract id (C…)"],
  ["NEXT_PUBLIC_USDC_CONTRACT_ID", "SEP-41 asset contract id used for vaults"],
  ["NEXT_PUBLIC_USDC_SYMBOL / NEXT_PUBLIC_USDC_DECIMALS", "Asset display metadata"],
  ["NEXT_PUBLIC_EXPLORER_BASE_URL", "Block explorer root for transaction links"],
  ["NEXT_PUBLIC_ENABLE_DEV_FIXTURES", "true only for local UI fixtures without a contract"],
];

export default function DocsPage() {
  return (
    <div className="hv-container space-y-10 py-12">
      <PageHeader
        eyebrow="Documentation"
        title="Run, verify and integrate"
        description="HeirVault-app is a Next.js client for the HeirVault Soroban contract. It consumes the official heirvault-sdk and reads its contract id from environment configuration."
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardHeader title="Local development" />
          <CardBody className="space-y-3 text-sm text-content">
            <p>Install dependencies and start the development server:</p>
            <pre className="overflow-x-auto rounded-lg bg-surface-raised p-3 font-mono text-xs">
              npm ci{"\n"}npm run dev
            </pre>
            <p>Validation and tests:</p>
            <pre className="overflow-x-auto rounded-lg bg-surface-raised p-3 font-mono text-xs">
              npm run typecheck{"\n"}npm run lint{"\n"}npm test{"\n"}npm run build
            </pre>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Repository ecosystem" />
          <CardBody className="space-y-3 text-sm text-content">
            <ul className="space-y-2">
              <li>
                <a className="hv-link" href="https://github.com/HeirVault/HeirVault-app" target="_blank" rel="noreferrer">
                  HeirVault-app
                </a>{" "}
                — this frontend
              </li>
              <li>
                <a className="hv-link" href="https://github.com/HeirVault/heirvault-sdk" target="_blank" rel="noreferrer">
                  heirvault-sdk
                </a>{" "}
                — typed contract client and transaction pipeline
              </li>
              <li>
                <a className="hv-link" href="https://github.com/HeirVault/heirvault-contracts" target="_blank" rel="noreferrer">
                  heirvault-contracts
                </a>{" "}
                — Soroban vault contract
              </li>
            </ul>
            <p>
              Read <Link href="/how-it-works" className="hv-link">how it works</Link> for the lifecycle and
              role model.
            </p>
          </CardBody>
        </Card>
      </div>

      <section aria-labelledby="env-heading" className="space-y-4">
        <h2 id="env-heading" className="text-2xl font-semibold text-content-strong">
          Environment variables
        </h2>
        <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Required and optional public environment variables</caption>
            <thead className="border-b border-border bg-surface-raised text-xs uppercase tracking-wide text-muted">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Variable</th>
                <th scope="col" className="px-4 py-3 font-medium">Purpose</th>
              </tr>
            </thead>
            <tbody>
              {ENV_VARS.map(([name, purpose]) => (
                <tr key={name} className="border-b border-border last:border-0">
                  <td className="px-4 py-3 font-mono text-xs text-content-strong">{name}</td>
                  <td className="px-4 py-3 text-content">{purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted">
          All variables are public build-time configuration. Never place secret keys or privileged credentials
          in NEXT_PUBLIC_* variables.
        </p>
      </section>
    </div>
  );
}
