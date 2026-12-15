import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";

export const metadata = { title: "Terms — HeirVault" };

export default function TermsPage() {
  return (
    <div className="hv-container space-y-8 py-12">
      <PageHeader
        eyebrow="Terms"
        title="Software notice"
        description="HeirVault-app is open-source client software. Using it does not create a custodial or legal advisory relationship."
      />
      <div className="space-y-4">
        <Card>
          <CardHeader title="Non-custodial software" />
          <CardBody className="text-sm text-content">
            The interface prepares and submits transactions to a Soroban smart contract that you authorize with
            your own wallet. The developers do not hold your assets, keys or beneficiary records and cannot
            recover funds sent to an incorrect address or released under the contract rules you configured.
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Network fees and irreversibility" />
          <CardBody className="text-sm text-content">
            Stellar transactions require network fees and become irreversible once confirmed. Blockchain
            availability, RPC providers and wallet extensions are third-party services outside this
            application&rsquo;s control.
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="No warranty" />
          <CardBody className="text-sm text-content">
            The software is provided as-is under its repository license. Verify the deployed contract id and
            network before funding a vault, and review the on-chain state through public verification.
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
