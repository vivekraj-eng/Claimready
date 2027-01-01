import { Link } from 'react-router-dom';
import { ClipboardCheck, DatabaseBackup, FilePlus2, ShieldAlert } from 'lucide-react';
import { SeverityBadge, StatusBadge } from '@/components/StatusBadge';
import { useApp } from '@/context/AppContext';
import { deriveQaStatus, formatCurrency, formatDate, runDeterministicChecks } from '@/lib/utils';

export function ReviewPage() {
  const { claims, activeClaimId, setActiveClaimId, loadSampleClaims } = useApp();

  if (claims.length === 0) {
    return (
      <section className="flex flex-col items-center justify-center rounded-card border border-border bg-surface-elevated px-6 py-14 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-surface-muted text-text-muted">
          <ClipboardCheck className="h-5 w-5" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-text-primary">No claim selected for QA review</h2>
        <p className="mt-1.5 max-w-md text-sm text-text-secondary">
          Load the 3 built-in synthetic sample claims or create a new draft to run deterministic date, total, and policy-limit checks.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={loadSampleClaims}
            className="inline-flex items-center gap-2 rounded-control bg-accent px-4 py-2 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover"
          >
            <DatabaseBackup className="h-4 w-4" />
            Load Sample Claims
          </button>
          <Link
            to="/new"
            className="inline-flex items-center gap-2 rounded-control border border-border bg-surface px-4 py-2 text-sm font-medium text-text-primary transition-colors hover:bg-surface-muted"
          >
            <FilePlus2 className="h-4 w-4" />
            New Claim
          </Link>
        </div>
      </section>
    );
  }

  const activeClaim = claims.find((c) => c.id === activeClaimId) ?? claims[0];
  const checks = runDeterministicChecks(activeClaim);
  const status = deriveQaStatus(activeClaim);
  const lineItemTotal = activeClaim.lineItems.reduce((sum, item) => sum + item.amount, 0);

  return (
    <div className="space-y-6">
      {/* Claim switcher */}
      <section className="flex flex-col justify-between gap-3 rounded-card border border-border bg-surface-elevated p-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <label htmlFor="review-claim-select" className="text-sm font-medium text-text-secondary">
            Active claim
          </label>
          <select
            id="review-claim-select"
            value={activeClaim.id}
            onChange={(e) => setActiveClaimId(e.target.value)}
            className="h-9 rounded-control border border-border bg-surface px-3 text-sm font-medium text-text-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          >
            {claims.map((claim) => (
              <option key={claim.id} value={claim.id}>
                {claim.id} — {claim.patientName}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2.5">
          <StatusBadge status={status} />
          <span className="text-xs text-text-muted">Deterministic QA only (no AI calls in Step 1)</span>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Claim summary */}
        <section className="space-y-4 rounded-card border border-border bg-surface-elevated p-5 lg:col-span-7">
          <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
            <div>
              <p className="font-mono text-xs font-semibold text-accent">{activeClaim.id}</p>
              <h2 className="mt-0.5 text-lg font-semibold text-text-primary">{activeClaim.patientName}</h2>
              <p className="text-xs text-text-muted">
                {activeClaim.payerName} · {activeClaim.policyNumber}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-text-muted">Billed Amount</p>
              <p className="text-lg font-semibold text-text-primary">{formatCurrency(activeClaim.billedAmount)}</p>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-text-muted">Service Category</dt>
              <dd className="mt-0.5 font-medium text-text-primary">{activeClaim.serviceCategory}</dd>
            </div>
            <div>
              <dt className="text-xs text-text-muted">Admission</dt>
              <dd className="mt-0.5 font-medium text-text-primary">{formatDate(activeClaim.admissionDate)}</dd>
            </div>
            <div>
              <dt className="text-xs text-text-muted">Discharge</dt>
              <dd className="mt-0.5 font-medium text-text-primary">{formatDate(activeClaim.dischargeDate)}</dd>
            </div>
            <div>
              <dt className="text-xs text-text-muted">Policy Limit</dt>
              <dd className="mt-0.5 font-medium text-text-primary">{formatCurrency(activeClaim.policyLimit)}</dd>
            </div>
            <div>
              <dt className="text-xs text-text-muted">Itemized Sum</dt>
              <dd className="mt-0.5 font-medium text-text-primary">{formatCurrency(lineItemTotal)}</dd>
            </div>
            <div>
              <dt className="text-xs text-text-muted">Record Type</dt>
              <dd className="mt-0.5 font-medium text-text-primary">Synthetic</dd>
            </div>
          </dl>

          <div className="overflow-hidden rounded-control border border-border">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-surface-muted text-text-muted">
                <tr>
                  <th className="px-3 py-2 font-medium">Code</th>
                  <th className="px-3 py-2 font-medium">Description</th>
                  <th className="px-3 py-2 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-surface">
                {activeClaim.lineItems.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-3 py-4 text-center text-text-muted">
                      No line items entered.
                    </td>
                  </tr>
                ) : (
                  activeClaim.lineItems.map((item) => (
                    <tr key={item.id}>
                      <td className="px-3 py-2 font-mono text-text-secondary">{item.code || '—'}</td>
                      <td className="px-3 py-2 text-text-primary">{item.description || 'Untitled service'}</td>
                      <td className="px-3 py-2 text-right font-medium text-text-primary">
                        {formatCurrency(item.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {activeClaim.notes && (
            <div className="rounded-control border border-border bg-surface-muted px-3.5 py-2.5 text-xs leading-relaxed text-text-secondary">
              <span className="font-semibold text-text-primary">Notes: </span>
              {activeClaim.notes}
            </div>
          )}
        </section>

        {/* Right: Deterministic checks panel */}
        <section className="space-y-4 rounded-card border border-border bg-surface-elevated p-5 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h3 className="text-sm font-semibold text-text-primary">Deterministic Rule Checks</h3>
            <span className="text-[11px] font-medium text-text-muted">TypeScript engine</span>
          </div>

          <ul className="space-y-3">
            {checks.map((check) => (
              <li key={check.id} className="rounded-control border border-border bg-surface p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-text-primary">{check.label}</span>
                  <SeverityBadge severity={check.severity} />
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-text-secondary">{check.detail}</p>
              </li>
            ))}
          </ul>

          <div className="flex items-start gap-2.5 rounded-control border border-border bg-surface-muted p-3 text-xs leading-relaxed text-text-secondary">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
            <span>
              Pre-submission QA guidance only. Final submission and payer adjudication decisions always remain with authorized staff.
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
