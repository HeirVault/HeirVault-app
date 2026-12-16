import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";

export const metadata = { title: "Privacy — HeirVault" };

export default function PrivacyPage() {
  return (
    <div className="hv-container space-y-8 py-12">
      <PageHeader
        eyebrow="Privacy"
        title="Privacy summary"
        description="What HeirVault stores in your browser and what is public on the Stellar network."
      />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardHeader title="What we never collect" />
          <CardBody>
            <ul className="list-inside list-disc space-y-2 text-sm text-content">
              <li>Private keys, secret seeds or wallet passwords</li>
              <li>Seed phrases or recovery words</li>
              <li>Wallet signatures outside the transaction flow you initiate</li>
              <li>Analytics or advertising identifiers</li>
            </ul>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Stored in your browser" />
          <CardBody>
            <ul className="list-inside list-disc space-y-2 text-sm text-content">
              <li>The last wallet adapter id you connected, so it can be restored</li>
              <li>Local vault labels, drafts and the history of transactions you submitted</li>
              <li>
                Sanitized crash diagnostics sent to this deployment&apos;s same-origin logging endpoint:
                route path, timestamp, error type/message (with Stellar addresses, contract ids, keys and
                transaction hashes redacted). No analytics identifiers, wallet data or labels are included.
              </li>
            </ul>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Public on-chain data" />
          <CardBody>
            <p className="text-sm text-content">
              Stellar is a public ledger. Vault owners, beneficiaries, allocations, token balances, activation
              state and transaction hashes are public forever. Labels and descriptions you add in the app are
              kept locally and are not published by the frontend, though anyone can see the raw vault
              participants on-chain.
            </p>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Third-party services" />
          <CardBody>
            <p className="text-sm text-content">
              The app reads from the configured Soroban RPC endpoint and links to a block explorer. Those
              providers receive network requests from your browser, including the vault ids and addresses you
              view. Your wallet extension handles signing in its own context.
            </p>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
