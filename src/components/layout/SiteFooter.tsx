import Link from "next/link";

import { getContractConfig } from "@/lib/stellar/config";

export function SiteFooter() {
  const config = getContractConfig();

  return (
    <footer className="border-t border-border bg-surface">
      <div className="hv-container grid grid-cols-1 gap-8 py-10 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-1">
          <p className="font-medium text-content-strong">HeirVault</p>
          <p className="mt-2 max-w-xs text-muted">
            Programmable digital inheritance on Stellar. Assets are released to named beneficiaries only when
            the activation conditions you configure are satisfied.
          </p>
        </div>
        <nav aria-label="Product links" className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-content-strong">Product</p>
          <ul className="space-y-1.5 text-muted">
            <li><Link className="hover:text-content-strong" href="/dashboard">Dashboard</Link></li>
            <li><Link className="hover:text-content-strong" href="/vault/new">Create a vault</Link></li>
            <li><Link className="hover:text-content-strong" href="/beneficiaries">Beneficiaries</Link></li>
            <li><Link className="hover:text-content-strong" href="/verify">Public verification</Link></li>
          </ul>
        </nav>
        <nav aria-label="Resource links" className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-content-strong">Resources</p>
          <ul className="space-y-1.5 text-muted">
            <li><Link className="hover:text-content-strong" href="/how-it-works">How it works</Link></li>
            <li><Link className="hover:text-content-strong" href="/security">Security</Link></li>
            <li><Link className="hover:text-content-strong" href="/faq">FAQ</Link></li>
            <li><Link className="hover:text-content-strong" href="/docs">Documentation</Link></li>
          </ul>
        </nav>
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-content-strong">Legal &amp; network</p>
          <ul className="space-y-1.5 text-muted">
            <li><Link className="hover:text-content-strong" href="/privacy">Privacy</Link></li>
            <li><Link className="hover:text-content-strong" href="/terms">Terms</Link></li>
          </ul>
          <div className="space-y-1 pt-2 text-xs">
            <p>
              Network: <span className="text-content-strong">{config.network.label}</span>
            </p>
            <p className="break-all">
              Contract:{" "}
              <span className="font-mono text-content-strong">
                {config.contractId ?? "not configured"}
              </span>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
