import Link from "next/link";

import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";

export const metadata = { title: "Security — HeirVault" };

const PRACTICES = [
  {
    title: "Keys never leave your wallet",
    body: "HeirVault requests only a public address and transaction signatures. It never asks for a secret key, seed phrase or password, and no key material is written to local storage, URLs or logs.",
  },
  {
    title: "Contract authorization is the source of truth",
    body: "The interface hides or disables actions that do not apply to your role, but those checks are only convenience. Every write is re-validated by the Soroban contract's require_auth rules and state machine.",
  },
  {
    title: "Honest transaction states",
    body: "A transaction is labelled confirmed only after Soroban RPC reports a successful ledger result and the SDK witnesses the hash. Rejections, failed simulations and unconfirmed submissions are shown as such.",
  },
  {
    title: "Network checks before signing",
    body: "The wallet's reported passphrase is compared with the app's configured network. A mismatch shows a persistent warning and blocks write actions before a signature is requested.",
  },
  {
    title: "No custody, no backend secrets",
    body: "The app is a static client configuration plus public RPC reads. It has no server-side private keys, no custodial signer and no database containing beneficiary secrets.",
  },
  {
    title: "Public data is read-only",
    body: "Public verification pages read contract state without a wallet. They display identifiers, allocations and confirmation hashes without exposing any off-chain personal labels stored in a browser.",
  },
];

export default function SecurityPage() {
  return (
    <div className="hv-container space-y-10 py-12">
      <PageHeader
        eyebrow="Security"
        title="Security model and transparency"
        description="HeirVault is self-custodial software. This page describes what the frontend does, what it deliberately cannot do, and where the contract remains authoritative."
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {PRACTICES.map((practice) => (
          <Card key={practice.title}>
            <CardHeader title={practice.title} />
            <CardBody>
              <p className="text-sm text-content">{practice.body}</p>
            </CardBody>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader title="Reporting and verification" />
        <CardBody className="space-y-3 text-sm text-content">
          <p>
            Every submitted transaction is linked to the configured block explorer from its confirmation hash
            and ledger. If a hash cannot be observed, the interface reports an unconfirmed state rather than
            inventing one.
          </p>
          <p>
            For the cryptographic and state-machine guarantees, inspect the deployed contract and its published
            specification. See the <Link href="/docs" className="hv-link">documentation page</Link> for
            repository links and environment configuration.
          </p>
        </CardBody>
      </Card>
    </div>
  );
}
